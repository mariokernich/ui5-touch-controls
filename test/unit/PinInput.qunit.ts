import type Popover from "sap/m/Popover";
import { ValueState } from "sap/ui/core/library";
import Device from "sap/ui/Device";
import type Button from "ui5/touch/controls/Button";
import NumberPad from "ui5/touch/controls/NumberPad";
import PinInput from "ui5/touch/controls/PinInput";
import { SizeMode } from "ui5/touch/controls/library";
import {
	cleanUp,
	EventLog,
	keydown,
	place,
	render,
	tap,
	type,
	waitFor,
} from "./helpers";

function native(control: PinInput): HTMLInputElement {
	return control.getDomRef("inner") as HTMLInputElement;
}

function boxes(control: PinInput): HTMLElement[] {
	return Array.from(control.getDomRef("boxes")?.children ?? []) as HTMLElement[];
}

function filled(control: PinInput): number {
	return boxes(control).filter((box) => box.classList.contains("sizedPinInputBoxFilled")).length;
}

/** the box the next digit goes into */
function next(control: PinInput): number {
	return boxes(control).findIndex((box) => box.classList.contains("sizedPinInputBoxNext"));
}

/** Runs the test as if in Safari or as if in another browser, whichever this is. */
function runIn(isSafari: boolean, test: () => void): void {
	// read-only to an application, which is right; a test plays the browser
	const browser = Device.browser as { safari: boolean };
	const safari = browser.safari;
	browser.safari = isSafari;

	try {
		test();
	} finally {
		browser.safari = safari;
	}
}

/** in Safari, which the field has something to hide from */
const inSafari = (test: () => void) => {
	runIn(true, test);
};

/** in a browser that a password may be a password to */
const outsideOfSafari = (test: () => void) => {
	runIn(false, test);
};

QUnit.module("PinInput", {
	afterEach: cleanUp,
});

QUnit.test("has a box per digit and tells about every one of them", (assert) => {
	outsideOfSafari(() => {
		const pin = place(new PinInput({ length: 4 }));
		const log = new EventLog().listen(pin, "liveChange", "complete", "change");

		assert.strictEqual(boxes(pin).length, 4);
		assert.strictEqual(next(pin), 0);

		type(native(pin), "1");
		type(native(pin), "12");
		assert.strictEqual(filled(pin), 2);
		assert.strictEqual(next(pin), 2);
		assert.strictEqual(pin.getValue(), "12");

		type(native(pin), "123");
		assert.deepEqual(log.names(), ["liveChange", "liveChange", "liveChange"]);

		type(native(pin), "1234");
		assert.strictEqual(log.count("complete"), 1);
		assert.deepEqual(log.last("complete"), { value: "1234" });
		assert.strictEqual(next(pin), 3, "the last box stays the one that is marked");

		type(native(pin), "12345");
		assert.strictEqual(native(pin).value, "1234", "there is no fifth digit");
		assert.strictEqual(log.count("complete"), 1, "and nothing to complete again");

		keydown(native(pin), "Enter");
		keydown(native(pin), "Enter");
		assert.strictEqual(log.count("change"), 1);
		assert.deepEqual(log.last("change"), { value: "1234" });
	});
});

QUnit.test("takes digits only, also out of what is pasted", (assert) => {
	const pin = place(new PinInput({ length: 6 }));
	const log = new EventLog().listen(pin, "complete", "liveChange");

	type(native(pin), "a");
	assert.strictEqual(native(pin).value, "");
	assert.strictEqual(log.count("liveChange"), 0);

	type(native(pin), " 123-456 ");
	assert.strictEqual(pin.getValue(), "123456");
	assert.deepEqual(log.last("complete"), { value: "123456" });
});

QUnit.test("keeps the digits of a PIN out of the page", (assert) => {
	outsideOfSafari(() => {
		const pin = place(new PinInput({ value: "4711" }));

		assert.strictEqual(native(pin).type, "password");
		assert.strictEqual(native(pin).getAttribute("autocomplete"), "one-time-code");
		assert.strictEqual(native(pin).value, "4711");
		assert.strictEqual(filled(pin), 4);
		assert.notOk(pin.getDomRef()?.outerHTML.includes("4711"), pin.getDomRef()?.outerHTML);
		assert.strictEqual(pin.getDomRef("boxes")?.textContent, "");
		assert.strictEqual(pin.getDomRef("boxes")?.getAttribute("aria-hidden"), "true");

		pin.setMasked(false);
		render();
		assert.strictEqual(native(pin).type, "text");
		assert.strictEqual(pin.getDomRef("boxes")?.textContent, "4711");
	});
});

QUnit.test("is no password to Safari, which would offer to make one up", (assert) => {
	inSafari(() => {
		const pin = place(new PinInput({ length: 4, value: "4" }));
		const log = new EventLog().listen(pin, "liveChange", "complete");

		assert.strictEqual(native(pin).type, "text");
		assert.strictEqual(native(pin).inputMode, "numeric");
		assert.strictEqual(native(pin).value, "•", "the digit is not in there");

		type(native(pin), "•7");
		assert.strictEqual(pin.getValue(), "47", "the next digit is added");
		assert.strictEqual(native(pin).value, "••");
		assert.strictEqual(filled(pin), 2);

		type(native(pin), "•");
		assert.strictEqual(pin.getValue(), "4", "the last one is taken away");

		type(native(pin), "•711");
		assert.strictEqual(pin.getValue(), "4711", "several at once");
		assert.strictEqual(log.count("complete"), 1);
		assert.deepEqual(log.last("complete"), { value: "4711" });

		type(native(pin), "•••••");
		assert.strictEqual(pin.getValue(), "4711", "there is no fifth digit");

		type(native(pin), "0815");
		assert.strictEqual(pin.getValue(), "0815", "a code of the device takes the place of all");
		assert.strictEqual(native(pin).value, "••••");

		pin.setValue("");
		assert.strictEqual(native(pin).value, "");
		assert.strictEqual(filled(pin), 0);

		pin.setMasked(false);
		pin.setValue("12");
		render();
		assert.strictEqual(native(pin).value, "12", "a code that may be seen is no secret");
	});
});

QUnit.test("stays a password in Safari with a keyboard of its own", (assert) => {
	inSafari(() => {
		const pin = place(new PinInput({ showKeyboard: true, keyboard: new NumberPad() }));

		// nothing of the device comes up, and the keyboard tells what is typed
		assert.strictEqual(native(pin).type, "password");
		assert.strictEqual(native(pin).inputMode, "none");
	});
});

QUnit.test("can be emptied for another try from its own event", (assert) => {
	const pin = place(new PinInput());
	let tries = 0;

	pin.attachComplete(() => {
		tries++;
		pin.setValue("");
		pin.setValueStateText("That was wrong");
		pin.setValueState(ValueState.Error);
	});
	native(pin).focus();
	type(native(pin), "1234");
	render();

	assert.strictEqual(filled(pin), 0);
	assert.strictEqual(next(pin), 0);
	assert.strictEqual(document.activeElement, native(pin), "the focus stays");
	assert.strictEqual(native(pin).getAttribute("aria-invalid"), "true");
	assert.strictEqual(pin.getDomRef("stateText")?.textContent, "That was wrong");

	type(native(pin), "1234");
	assert.strictEqual(tries, 2, "the same PIN counts again");
});

QUnit.test("emptied while a digit is reported it is not complete", (assert) => {
	const pin = place(new PinInput());
	const log = new EventLog().listen(pin, "complete");

	pin.attachLiveChange(() => {
		pin.setValue("");
	});
	type(native(pin), "1234");
	assert.strictEqual(log.count("complete"), 0);
});

QUnit.test("the caret stays at the end", (assert) => {
	const pin = place(new PinInput({ value: "12" }));

	native(pin).focus();
	assert.strictEqual(native(pin).selectionStart, 2);
	assert.ok(keydown(native(pin), "ArrowLeft").defaultPrevented);
	assert.notOk(keydown(native(pin), "Backspace").defaultPrevented);

	native(pin).setSelectionRange(0, 0);
	tap(native(pin));
	assert.strictEqual(native(pin).selectionStart, 2, "a tap does not move it");
});

QUnit.test("a number pad types into it and stays until it is left", async (assert) => {
	const pad = new NumberPad();
	const pin = place(new PinInput({ showKeyboard: true, keyboard: pad }));
	const log = new EventLog().listen(pin, "complete", "change");
	const popover = () => pin.getAggregation("_keyboardPopover") as Popover;
	const push = (key: string) => {
		(pad.getAggregation("_buttons") as Button[])
			.find((button) => button.getText() === key)
			?.firePress();
	};

	assert.strictEqual(native(pin).getAttribute("inputmode"), "none");
	native(pin).focus();
	await waitFor(() => popover().isOpen(), "the pad did not open");

	for (const key of ["4", "7", "1", "1", "9"]) {
		push(key);
	}
	assert.strictEqual(pin.getValue(), "4711");
	assert.strictEqual(log.count("complete"), 1);
	assert.ok(popover().isOpen());

	native(pin).blur();
	await waitFor(() => !popover().isOpen(), "the pad did not close");
	assert.strictEqual(log.count("change"), 1);
});

QUnit.test("the boxes are as big as a button of the size", (assert) => {
	const pin = place(new PinInput({ size: SizeMode["2XL"], length: 5 }));
	const box = boxes(pin)[0].getBoundingClientRect();
	const field = native(pin).getBoundingClientRect();
	const all = pin.getDomRef("boxes")?.getBoundingClientRect() as DOMRect;

	assert.ok(Math.abs(box.width - box.height) < 0.5, `${box.width} x ${box.height}`);
	assert.deepEqual(
		[field.left, field.width, field.top, field.height].map(Math.round),
		[all.left, all.width, all.top, all.height].map(Math.round),
		"and the whole of it can be tapped",
	);
});

QUnit.test("fits into less room than it would like", (assert) => {
	const holder = document.getElementById("qunit-fixture") as HTMLElement;

	holder.style.width = "200px";
	try {
		const pin = place(new PinInput({ size: SizeMode["6XL"], length: 8 }));

		assert.ok(
			(pin.getDomRef("boxes")?.scrollWidth ?? 0) <= 200,
			`${pin.getDomRef("boxes")?.scrollWidth ?? 0}`,
		);
		assert.ok(boxes(pin)[7].getBoundingClientRect().width > 5, "every box can be seen");
	} finally {
		holder.style.width = "";
	}
});
