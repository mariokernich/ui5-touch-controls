/**
 * What holds for every control, whichever it is: that it cleans up after
 * itself, that two of them get along on one page, that it can be a template.
 *
 * UI5 has a collection of such tests for its own libraries
 * (sap/ui/test/generic), which is not meant for others and is not delivered in
 * full either. These are made after it. A new control is tested as soon as the
 * library lists it.
 */
import type Control from "sap/ui/core/Control";
import Element from "sap/ui/core/Element";
import { cleanUp, place, render, wait } from "./helpers";

type ControlClass = new () => Control;

/** abstract, or not a control on its own */
const NOT_ON_ITS_OWN = ["ui5.touch.controls.KeyboardBase"];

const libraries = (
	sap.ui.getCore() as unknown as {
		getLoadedLibraries(): Record<string, { controls: string[] }>;
	}
).getLoadedLibraries();
const names = libraries["ui5.touch.controls"].controls.filter(
	(name) => !NOT_ON_ITS_OWN.includes(name),
);

/** the class of a control the library lists */
function load(name: string): Promise<ControlClass> {
	return new Promise((resolve, reject) => {
		sap.ui.require([name.replace(/\./g, "/")], resolve, reject);
	});
}

/** the ids of all controls and elements there are */
function living(): string[] {
	const ids: string[] = [];
	(
		Element as unknown as {
			registry: { forEach(callback: (element: Element, id: string) => void): void };
		}
	).registry.forEach((element, id) => {
		ids.push(id);
	});

	return ids;
}

/** how often the Tab key stops in a control */
function tabStops(control: Control): number {
	return Array.from(
		control.getDomRef()?.parentElement?.querySelectorAll<HTMLElement>("*") ?? [],
	).filter(
		(element) =>
			control.getDomRef()?.contains(element) &&
			element.tabIndex >= 0 &&
			!element.matches(":disabled") &&
			element.getClientRects().length > 0,
	).length;
}

/** Counts who listens to the window and the document while the function runs. */
async function countListeners(run: () => Promise<void> | void): Promise<number> {
	const targets: EventTarget[] = [window, document, document.body];
	const heard = new Set<string>();
	const keys = new WeakMap<object, number>();
	let next = 0;
	const keyOf = (target: EventTarget, args: unknown[]): string => {
		const [type, listener, options] = args as [string, object, boolean | { capture?: boolean }];
		if (!keys.has(listener)) {
			keys.set(listener, next++);
		}
		const capture = typeof options === "object" ? options?.capture : options;
		return [targets.indexOf(target), type, keys.get(listener), Boolean(capture)].join();
	};

	for (const target of targets) {
		const add = target.addEventListener.bind(target);
		const remove = target.removeEventListener.bind(target);

		target.addEventListener = (...args: Parameters<typeof add>) => {
			const options = args[2];
			// one that is called once goes by itself
			if (args[1] && !(typeof options === "object" && options.once)) {
				heard.add(keyOf(target, args));
			}
			add(...args);
		};
		target.removeEventListener = (...args: Parameters<typeof remove>) => {
			if (args[1]) {
				heard.delete(keyOf(target, args));
			}
			remove(...args);
		};
	}

	try {
		await run();
		// what is put off to the next moment
		await wait(50);
	} finally {
		for (const target of targets) {
			// the ones of the prototype again
			delete (target as Partial<EventTarget>).addEventListener;
			delete (target as Partial<EventTarget>).removeEventListener;
		}
	}

	return heard.size;
}

/** the markup without the ids, which are different ones for every control */
function markupOf(control: Control): string {
	const dom = control.getDomRef()?.cloneNode(true) as HTMLElement;
	const own = control.getId();

	return dom.outerHTML
		.split(own)
		.join("ID")
		.replace(/__\w+?\d+/g, "ID");
}

QUnit.module("every control", {
	afterEach: cleanUp,
});

QUnit.test("is listed by the library", (assert) => {
	assert.ok(names.length > 20, `${names.length} controls`);
});

for (const name of names) {
	const shortName = name.replace("ui5.touch.controls.", "");

	QUnit.test(`${shortName} can be set up in one go, and set to what it is`, async (assert) => {
		const control = new (await load(name))();
		place(control);

		const metadata = control.getMetadata() as unknown as {
			getAllProperties(): Record<string, { _sGetter: string; _sMutator: string }>;
			getRenderer(): { apiVersion?: number };
		};
		const accessors = control as unknown as Record<string, (value?: unknown) => unknown>;

		for (const [property, { _sGetter: getter, _sMutator: setter }] of Object.entries(
			metadata.getAllProperties(),
		)) {
			const value = accessors[getter]();
			assert.strictEqual(accessors[setter](value), control, `${setter} returns the control`);
			assert.deepEqual(accessors[getter](), value, `${property} is what it was`);
		}
		assert.ok((metadata.getRenderer().apiVersion ?? 1) >= 2, "it is rendered in place");
	});

	QUnit.test(`${shortName} is reached with the Tab key unless it is disabled`, async (assert) => {
		const Class = await load(name);
		const properties = new Class().getMetadata().getAllProperties() as Record<string, unknown>;

		for (const [property, isReached] of [
			["enabled", false],
			["editable", true],
		] as const) {
			if (property in properties) {
				const control = place(new Class());
				const usual = tabStops(control);

				control.setProperty(property, false);
				render();
				// one that is empty has nothing to go to, whatever it is
				assert.strictEqual(
					tabStops(control) > 0,
					isReached && usual > 0,
					`with ${property} false, and ${usual} stops without it`,
				);
			}
		}
		assert.ok(true, "not every control can be used");
	});

	QUnit.test(`${shortName} leaves nothing behind`, async (assert) => {
		const Class = await load(name);
		const liveAndDie = () => {
			const control = new Class();
			control.placeAt("qunit-fixture");
			render();
			control.invalidate();
			render();
			control.destroy();
			render();
		};

		// UI5 creates and listens to some things once, and keeps them
		liveAndDie();
		const before = living();

		assert.strictEqual(await countListeners(liveAndDie), 0, "nobody listens any more");
		assert.deepEqual(
			living().filter((id) => !before.includes(id)),
			[],
			"every element is destroyed",
		);
	});

	QUnit.test(`${shortName} creates its parts once`, async (assert) => {
		const control = place(new (await load(name))());
		const before = living().length;

		control.invalidate();
		render();
		control.invalidate();
		render();

		assert.strictEqual(living().length, before, "however often it is rendered");
	});

	QUnit.test(`${shortName} can be a template, and be there twice`, async (assert) => {
		const control = place(new (await load(name))());
		const copy = place(control.clone());

		assert.strictEqual(markupOf(copy), markupOf(control), "the copy looks the same");

		const ids = Array.from(
			document.querySelectorAll("#qunit-fixture [id]"),
			(element) => element.id,
		);
		assert.deepEqual(
			ids.filter((id, index) => ids.indexOf(id) !== index),
			[],
			"no id is there twice",
		);
	});
}

QUnit.test("the check for what is left behind finds something", async (assert) => {
	const listener = () => undefined;

	assert.strictEqual(
		await countListeners(() => {
			window.addEventListener("resize", listener);
			document.addEventListener("keydown", listener, true);
			document.removeEventListener("keydown", listener);
		}),
		2,
		"one that is not taken away, and one that is taken away in the wrong phase",
	);
	window.removeEventListener("resize", listener);
	document.removeEventListener("keydown", listener, true);
});
