import HoldButton from "ui5/touch/controls/HoldButton";
import {
	cleanUp,
	EventLog,
	keydown,
	keyup,
	place,
	pointer,
	render,
	setLanguage,
	wait,
	waitFor,
} from "./helpers";

const HOLD_TIME = 150;

function create(): { button: HoldButton; dom: HTMLElement; log: EventLog } {
	const button = place(new HoldButton({ text: "Stop", holdTime: HOLD_TIME }));

	return {
		button: button,
		dom: button.getDomRef() as HTMLElement,
		log: new EventLog().listen(button, "press"),
	};
}

function fills(dom: HTMLElement): boolean {
	return dom.classList.contains("sizedHoldButtonFilling");
}

/** what a short note on the screen says, if there is one */
function toast(): string {
	const toasts = document.querySelectorAll(".sapMMessageToast");

	return toasts[toasts.length - 1]?.textContent ?? "";
}

QUnit.module("HoldButton", {
	afterEach: () => {
		cleanUp();
		document.querySelectorAll(".sapMMessageToast").forEach((dom) => {
			dom.remove();
		});
	},
});

QUnit.test("fires press once it was held long enough, and only then", async (assert) => {
	const { dom, log } = create();

	pointer(dom, "pointerdown");
	assert.ok(fills(dom), "it fills up");
	await wait(HOLD_TIME / 3);
	assert.strictEqual(log.count("press"), 0, "not yet");

	await waitFor(() => log.count("press") > 0, "it was never pressed");
	assert.notOk(fills(dom), "it empties again");

	pointer(dom, "pointerup");
	await wait(HOLD_TIME * 1.5);
	assert.strictEqual(log.count("press"), 1, "the finger that comes up presses nothing");
	assert.strictEqual(toast(), "", "and there is nothing to explain");
});

QUnit.test("a tap presses nothing and says what to do", async (assert) => {
	const { dom, log } = create();

	pointer(dom, "pointerdown");
	pointer(dom, "pointerup");
	assert.notOk(fills(dom));
	assert.strictEqual(toast(), "Keep the button pressed");

	await wait(HOLD_TIME * 1.5);
	assert.strictEqual(log.count("press"), 0);
});

for (const type of ["pointerleave", "pointercancel"] as const) {
	QUnit.test(`${type} lets go of it`, async (assert) => {
		const { dom, log } = create();

		pointer(dom, "pointerdown");
		pointer(dom, type);
		assert.notOk(fills(dom));

		await wait(HOLD_TIME * 1.5);
		assert.strictEqual(log.count("press"), 0);
	});
}

for (const key of ["Enter", " "]) {
	QUnit.test(`${key === " " ? "Space" : key} is held like a finger`, async (assert) => {
		const { dom, log } = create();

		assert.ok(keydown(dom, key).defaultPrevented, "the browser does not press it");
		keydown(dom, key, { repeat: true });
		assert.ok(fills(dom));
		await waitFor(() => log.count("press") > 0, "it was never pressed");
		keydown(dom, key, { repeat: true });
		assert.notOk(fills(dom), "the key has to come up before it counts again");
		assert.ok(keyup(dom, key).defaultPrevented);
		assert.strictEqual(log.count("press"), 1);

		keydown(dom, key);
		keyup(dom, key);
		assert.strictEqual(toast(), "Keep the button pressed");
		await wait(HOLD_TIME * 1.5);
		assert.strictEqual(log.count("press"), 1, "a short press is none");
	});
}

QUnit.test("the hint does not cover the button, wherever that is", async (assert) => {
	const { dom } = create();
	const boxOf = (element: Element) => element.getBoundingClientRect();
	dom.style.position = "fixed";
	dom.style.left = "200px";

	for (const place of ["top", "bottom"] as const) {
		dom.style.top = place === "top" ? "0" : "auto";
		dom.style.bottom = place === "bottom" ? "0" : "auto";
		document.querySelectorAll(".sapMMessageToast").forEach((hint) => {
			hint.remove();
		});

		pointer(dom, "pointerdown");
		pointer(dom, "pointerup");
		await waitFor(() => toast() !== "", "there is no hint");

		const button = boxOf(dom);
		const hint = boxOf(document.querySelector(".sapMMessageToast") as Element);
		assert.ok(
			hint.bottom <= button.top || hint.top >= button.bottom,
			`at the ${place}: the hint from ${hint.top} to ${hint.bottom}, the button from ${button.top} to ${button.bottom}`,
		);
	}
});

QUnit.test("the focus that leaves lets go of a key", async (assert) => {
	const { dom, log } = create();

	dom.focus();
	keydown(dom, "Enter");
	dom.blur();
	assert.notOk(fills(dom));

	await wait(HOLD_TIME * 1.5);
	assert.strictEqual(log.count("press"), 0);
});

QUnit.test("what cannot hold it has to ask twice", async (assert) => {
	const { dom, log } = create();

	dom.click();
	assert.strictEqual(log.count("press"), 0);
	assert.strictEqual(toast(), "Activate again to confirm");
	dom.click();
	assert.strictEqual(log.count("press"), 1);
	dom.click();
	assert.strictEqual(log.count("press"), 1, "and twice again");

	pointer(dom, "pointerdown");
	pointer(dom, "pointerup");
	dom.click();
	await wait(10);
	assert.strictEqual(log.count("press"), 1, "a tap in between starts over");
});

QUnit.test("disabled or destroyed while it is held, it presses nothing", async (assert) => {
	const first = create();
	const second = create();

	pointer(first.dom, "pointerdown");
	pointer(second.dom, "pointerdown");
	first.button.setEnabled(false);
	render();
	second.button.destroy();
	assert.notOk(fills(first.button.getDomRef() as HTMLElement));

	await wait(HOLD_TIME * 1.5);
	assert.strictEqual(first.log.count("press"), 0);
	assert.strictEqual(second.log.count("press"), 0);
});

QUnit.test("a rendering while it is held does not empty it", async (assert) => {
	const { button, log } = create();

	pointer(button.getDomRef() as HTMLElement, "pointerdown");
	button.setText("Stop now");
	render();
	assert.ok(fills(button.getDomRef() as HTMLElement));
	await waitFor(() => log.count("press") > 0, "it was never pressed");
	assert.strictEqual(log.count("press"), 1);
});

QUnit.test("tells a screen reader that it has to be held, in its language", (assert) => {
	const { button } = create();
	const description = () => {
		const dom = button.getDomRef() as HTMLElement;

		return document.getElementById(dom.getAttribute("aria-describedby") ?? "")?.textContent;
	};

	assert.strictEqual(description(), "Keep the button pressed");
	setLanguage("de");
	render();
	assert.strictEqual(description(), "Taste gedrückt halten");
});
