import Control from "sap/ui/core/Control";
import type RenderManager from "sap/ui/core/RenderManager";
import type Button from "ui5/touch/controls/Button";
import SignaturePad from "ui5/touch/controls/SignaturePad";
import { SizeMode } from "ui5/touch/controls/library";
import { cleanUp, EventLog, place, pointer, render, setLanguage } from "./helpers";

/**
 * A container with a renderer of the old, string-based kind - the kind that
 * puts what its children render into the page as HTML.
 */
const StringContainer = Control.extend("ui5.touch.controls.test.StringContainer", {
	metadata: {
		aggregations: {
			content: { type: "sap.ui.core.Control", multiple: true },
		},
	},
	renderer: function (rm: RenderManager, control: Control) {
		const legacy = rm as unknown as {
			write(html: string): void;
			writeControlData(control: Control): void;
		};

		legacy.write("<div");
		legacy.writeControlData(control);
		legacy.write(">");
		(control.getAggregation("content") as Control[]).forEach((child) => {
			rm.renderControl(child);
		});
		legacy.write("</div>");
	},
}) as unknown as new (settings: { content: Control[] }) => Control;

/**
 * The canvas of a pad. The browser only lets a pointer be captured that it
 * knows, and those of a test it does not - apart from the mouse.
 */
function canvasOf(pad: SignaturePad): HTMLCanvasElement {
	const canvas = pad.getDomRef("canvas") as HTMLCanvasElement;

	canvas.setPointerCapture = () => undefined;

	return canvas;
}

/** draws a line across the pad */
function stroke(pad: SignaturePad, init?: PointerEventInit): void {
	const canvas = canvasOf(pad);
	const box = canvas.getBoundingClientRect();
	const at = (x: number, y: number): PointerEventInit => ({
		clientX: box.left + x,
		clientY: box.top + y,
		...init,
	});

	pointer(canvas, "pointerdown", at(10, 10));
	pointer(canvas, "pointermove", at(40, 30));
	pointer(canvas, "pointermove", at(80, 20));
	pointer(canvas, "pointerup", at(80, 20));
}

QUnit.module("SignaturePad", {
	afterEach: cleanUp,
});

QUnit.test("the line, the hint and the clear button stand beside the canvas, not inside it", (assert) => {
	const pad = new SignaturePad({ width: "300px", height: "120px" });
	place(new StringContainer({ content: [pad] }));

	assert.strictEqual(canvasOf(pad).children.length, 0, "the canvas holds nothing");
	assert.deepEqual(
		[...(pad.getDomRef("frame")?.children ?? [])].map((child) => child.tagName),
		["CANVAS", "SPAN", "SPAN", "DIV"],
	);
});

QUnit.test("a stroke signs the pad and hands the picture over", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));
	const log = new EventLog().listen(pad, "change");

	assert.notOk(pad.isSigned());

	stroke(pad);

	assert.ok(pad.isSigned());
	assert.ok(pad.getValue().startsWith("data:image/png"), "a PNG data URL");
	assert.deepEqual(log.last("change"), { value: pad.getValue(), signed: true });
	assert.ok(pad.getDomRef("frame")?.classList.contains("sizedSignaturePadSigned"), "the hint is gone");
});

QUnit.test("a tap without a movement is no stroke", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));
	const log = new EventLog().listen(pad, "change");
	const canvas = canvasOf(pad);

	pointer(canvas, "pointerdown", { clientX: 20, clientY: 20 });
	pointer(canvas, "pointerup", { clientX: 20, clientY: 20 });

	assert.notOk(pad.isSigned());
	assert.strictEqual(log.count("change"), 0);
});

QUnit.test("the secondary mouse button does not draw", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));

	stroke(pad, { button: 2 });

	assert.notOk(pad.isSigned());
});

QUnit.test("a disabled pad takes no strokes", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px", enabled: false }));

	stroke(pad);

	assert.notOk(pad.isSigned());
});

QUnit.test("the clear button and an empty value empty the pad", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));
	const log = new EventLog().listen(pad, "change");
	const clear = pad.getAggregation("_clearButton") as Button;

	stroke(pad);
	clear.firePress();

	assert.notOk(pad.isSigned());
	assert.deepEqual(log.last("change"), { value: "", signed: false });

	stroke(pad);
	pad.setValue("");

	assert.notOk(pad.isSigned());
	assert.strictEqual(pad.getValue(), "");
});

QUnit.test("the hint and the tooltip of the clear button are the library's, in the language of the app", (assert) => {
	const pad = place(new SignaturePad());
	const hint = () => pad.getDomRef("placeholder")?.textContent;
	const clear = pad.getAggregation("_clearButton") as Button;

	assert.strictEqual(hint(), "Sign here");
	assert.strictEqual(clear.getTooltip_AsString(), "Clear");

	setLanguage("de");
	render();

	assert.strictEqual(hint(), "Hier unterschreiben");
	assert.strictEqual(clear.getTooltip_AsString(), "Löschen");
});

QUnit.test("a hint of the application stays as it was written", (assert) => {
	const custom = place(new SignaturePad({ placeholder: "Driver" }));
	const none = place(new SignaturePad({ placeholder: "" }));

	setLanguage("de");
	render();

	assert.strictEqual(custom.getDomRef("placeholder")?.textContent, "Driver");
	assert.strictEqual(none.getDomRef("placeholder"), null, "an empty hint leaves the line bare");
});

/** the points of a stroke, relative to the pad */
function at(pad: SignaturePad, x: number, y: number): PointerEventInit {
	const box = canvasOf(pad).getBoundingClientRect();

	return { clientX: box.left + x, clientY: box.top + y };
}

/** a finger that is not the first one on the screen */
const SECOND_FINGER: PointerEventInit = { pointerId: 12, pointerType: "touch", isPrimary: false };
const FINGER: PointerEventInit = { pointerId: 11, pointerType: "touch" };
const PEN: PointerEventInit = { pointerId: 20, pointerType: "pen" };

QUnit.test("undo takes back the last stroke, one at a time", (assert) => {
	const pad = place(
		new SignaturePad({ width: "300px", height: "120px", showUndoButton: true }),
	);
	const undo = pad.getAggregation("_undoButton") as Button;

	stroke(pad);
	const first = pad.getValue();
	pointer(canvasOf(pad), "pointerdown", at(pad, 100, 90));
	pointer(canvasOf(pad), "pointermove", at(pad, 200, 90));
	pointer(canvasOf(pad), "pointerup", at(pad, 200, 90));
	assert.notStrictEqual(pad.getValue(), first, "the second stroke is on the picture");

	const log = new EventLog().listen(pad, "change");

	undo.firePress();
	assert.strictEqual(pad.getValue(), first, "the picture is the one before it");
	assert.deepEqual(log.last("change"), { value: first, signed: true });

	undo.firePress();
	assert.notOk(pad.isSigned());
	assert.deepEqual(log.last("change"), { value: "", signed: false });
	assert.notOk(
		pad.getDomRef("frame")?.classList.contains("sizedSignaturePadSigned"),
		"the hint is back",
	);

	undo.firePress();
	assert.strictEqual(log.count("change"), 2, "on an empty pad there is nothing to take back");
});

QUnit.test("the undo button is only there when it is asked for", (assert) => {
	const pad = place(new SignaturePad());

	assert.strictEqual(pad.getDomRef("undo"), null);
	assert.ok(pad.getDomRef("clear"));

	pad.setShowUndoButton(true);
	pad.setShowClearButton(false);
	render();

	assert.strictEqual(
		(pad.getAggregation("_undoButton") as Button).getTooltip_AsString(),
		"Undo",
	);
	assert.ok(pad.getDomRef("undo"));
	assert.strictEqual(pad.getDomRef("clear"), null);
});

QUnit.test("a second finger does not draw into the stroke of the first", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));
	const canvas = canvasOf(pad);

	stroke(pad, FINGER);
	const alone = pad.getValue();
	pad.clear();

	const log = new EventLog().listen(pad, "change");

	pointer(canvas, "pointerdown", { ...at(pad, 10, 10), ...FINGER });
	pointer(canvas, "pointermove", { ...at(pad, 40, 30), ...FINGER });
	pointer(canvas, "pointerdown", { ...at(pad, 250, 100), ...SECOND_FINGER });
	pointer(canvas, "pointermove", { ...at(pad, 200, 100), ...SECOND_FINGER });
	pointer(canvas, "pointerup", { ...at(pad, 200, 100), ...SECOND_FINGER });
	assert.strictEqual(log.count("change"), 0, "the second finger ends nothing");

	pointer(canvas, "pointermove", { ...at(pad, 80, 20), ...FINGER });
	pointer(canvas, "pointerup", { ...at(pad, 80, 20), ...FINGER });

	assert.strictEqual(log.count("change"), 1);
	assert.strictEqual(pad.getValue(), alone, "the picture is that of the first finger alone");
});

QUnit.test("the hand that holds the pen may rest on the pad", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));
	const canvas = canvasOf(pad);

	stroke(pad, PEN);
	const signed = pad.getValue();
	pad.clear();

	// the palm comes down first and moves a little before the pen is there
	pointer(canvas, "pointerdown", { ...at(pad, 250, 100), ...FINGER });
	pointer(canvas, "pointermove", { ...at(pad, 245, 100), ...FINGER });
	stroke(pad, PEN);
	assert.strictEqual(pad.getValue(), signed, "what the palm drew is gone");

	pointer(canvas, "pointermove", { ...at(pad, 200, 90), ...FINGER });
	pointer(canvas, "pointerup", { ...at(pad, 200, 90), ...FINGER });
	stroke(pad, FINGER);
	assert.strictEqual(pad.getValue(), signed, "between two strokes of the pen it draws nothing");

	pad.clear();
	stroke(pad, FINGER);
	assert.ok(pad.isSigned(), "the next one to sign may use a finger");
});

QUnit.test("a pointer the device takes away leaves no stroke", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));
	const canvas = canvasOf(pad);
	const log = new EventLog().listen(pad, "change");

	pointer(canvas, "pointerdown", { ...at(pad, 10, 10), ...FINGER });
	pointer(canvas, "pointermove", { ...at(pad, 90, 40), ...FINGER });
	pointer(canvas, "pointercancel", { ...at(pad, 90, 40), ...FINGER });

	assert.notOk(pad.isSigned());
	assert.strictEqual(log.count("change"), 0);

	stroke(pad, SECOND_FINGER);
	assert.ok(pad.isSigned(), "the next stroke is one again");
});

QUnit.test("a pad that is disabled in the middle of a stroke can be signed again later", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));

	pointer(canvasOf(pad), "pointerdown", { ...at(pad, 10, 10), ...FINGER });
	pointer(canvasOf(pad), "pointermove", { ...at(pad, 90, 40), ...FINGER });
	pad.setEnabled(false);
	render();
	assert.notOk(pad.isSigned(), "the unfinished stroke is gone");

	pad.setEnabled(true);
	render();
	stroke(pad, SECOND_FINGER);
	assert.ok(pad.isSigned());
});

QUnit.test("a stroke whose end the pad has missed does not block it", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px" }));

	pointer(canvasOf(pad), "pointerdown", { ...at(pad, 10, 10), ...FINGER });
	pointer(canvasOf(pad), "pointermove", { ...at(pad, 90, 40), ...FINGER });

	// the first finger on the screen again: the other one must be gone
	stroke(pad, { ...FINGER, pointerId: 31 });

	assert.ok(pad.isSigned());
	assert.ok(pad.getValue(), "and the stroke is reported");
});

QUnit.test("the buttons stay together in the corner, and are as pale as the pad when it is disabled", (assert) => {
	const pad = place(new SignaturePad({ width: "300px", height: "120px", showUndoButton: true, size: SizeMode.XL }));
	const buttons = () => Array.from(pad.getDomRef()?.querySelectorAll("button") ?? []);

	for (const button of buttons()) {
		const { width, height } = button.getBoundingClientRect();
		assert.ok(Math.abs(width - height) < 1, `${width} x ${height} is square`);
	}

	pad.setEnabled(false);
	render();

	// the pad is pale as a whole, so a button in it must not be once more
	assert.deepEqual(buttons().map((button) => getComputedStyle(button).opacity), ["1", "1"]);
});
