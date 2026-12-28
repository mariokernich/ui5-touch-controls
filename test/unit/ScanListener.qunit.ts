import Dialog from "sap/m/Dialog";
import SapMButton from "sap/m/Button";
import SapMInput from "sap/m/Input";
import VBox from "sap/m/VBox";
import BarcodeInput from "ui5/touch/controls/BarcodeInput";
import Input from "ui5/touch/controls/Input";
import ScanListener from "ui5/touch/controls/ScanListener";
import {
	cleanUp,
	EventLog,
	keydown,
	place,
	press,
	render,
	waitFor,
} from "./helpers";

type $ScanListenerSettings = NonNullable<ConstructorParameters<typeof ScanListener>[1]>;

/** when the last key of the tests came, so that no two of them overlap */
let clock = 1_000_000;

/**
 * Sends a text the way a scanner does: every key goes down where the focus is
 * and, if nobody objects, ends up in the field there.
 *
 * @returns the event of the Enter at the end
 */
function scan(text: string, target: Element = document.body, gap = 5): KeyboardEvent {
	clock += 1000;
	for (const char of text) {
		clock += gap;
		if (
			!keydown(target, char, { timeStamp: clock }).defaultPrevented &&
			(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
		) {
			const start = target.selectionStart ?? target.value.length;

			target.setRangeText(char, start, target.selectionEnd ?? start, "end");
			target.dispatchEvent(new Event("input", { bubbles: true }));
		}
	}
	clock += gap;

	return keydown(target, "Enter", { timeStamp: clock });
}

function create(settings: $ScanListenerSettings = {}, ...items: VBox[]) {
	const listener = new ScanListener(settings);
	const box = new VBox({ items: items });

	box.addDependent(listener);
	place(box);

	return { listener: listener, box: box, log: new EventLog().listen(listener, "scan") };
}

QUnit.module("ScanListener", {
	afterEach: cleanUp,
});

QUnit.test("takes a scan although nothing has the focus", (assert) => {
	const { log } = create({ prefix: "]C1", suffix: "#" });
	const enter = scan("]C14006381333931#");

	assert.deepEqual(log.entries, [
		{ name: "scan", parameters: { value: "4006381333931", rawValue: "]C14006381333931#" } },
	]);
	assert.ok(enter.defaultPrevented, "the Enter does nothing else");
});

QUnit.test("leaves a person who types alone", (assert) => {
	const { log } = create();

	assert.notOk(scan("4711", document.body, 120).defaultPrevented);
	assert.notOk(scan("47").defaultPrevented, "two characters are none");
	assert.strictEqual(log.count("scan"), 0);
});

for (const [name, createField] of [
	["a field of this library", () => new Input({ value: "Miller" })],
	["a field of sap.m", () => new SapMInput({ value: "Miller" })],
] as const) {
	QUnit.test(`takes the code out of ${name} again`, (assert) => {
		const input = place<Input | SapMInput>(createField());
		const inputLog = new EventLog().listen(input, "submit", "change");
		const { log } = create();
		const native = input.getFocusDomRef() as HTMLInputElement;

		native.focus();
		native.setSelectionRange(3, 5);
		scan("4006381", native);

		assert.deepEqual(log.last("scan"), { value: "4006381", rawValue: "4006381" });
		assert.strictEqual(native.value, "Miller");
		assert.deepEqual([native.selectionStart, native.selectionEnd], [3, 5]);
		assert.strictEqual(input.getValue(), "Miller");
		assert.deepEqual(inputLog.names(), [], "it never hears of the Enter");

		press(native, "Enter");
		assert.strictEqual(inputLog.count("submit"), 1, "one of a person still arrives");
	});
}

QUnit.test("does not press the button that has the focus", (assert) => {
	const button = place(new SapMButton({ text: "Delete" }));
	const buttonLog = new EventLog().listen(button, "press");
	const { log } = create();
	const dom = button.getFocusDomRef() as HTMLElement;

	dom.focus();
	scan("AB 12", dom);

	assert.strictEqual(log.last("scan")?.value, "AB 12");
	assert.strictEqual(buttonLog.count("press"), 0);
});

QUnit.test("a BarcodeInput takes its scans itself", (assert) => {
	const barcode = place(new BarcodeInput());
	const barcodeLog = new EventLog().listen(barcode, "scan");
	const { log } = create();

	scan("4006381", barcode.getFocusDomRef() as HTMLElement);

	assert.strictEqual(barcodeLog.count("scan"), 1);
	assert.strictEqual(log.count("scan"), 0);
});

QUnit.test("listens only while its page is there, and enabled", (assert) => {
	const { listener, box, log } = create();

	listener.setEnabled(false);
	scan("4711");
	listener.setEnabled(true);
	box.setVisible(false);
	render();
	scan("4712");
	box.setVisible(true);
	render();
	scan("4713");
	listener.destroy();
	scan("4714");

	assert.deepEqual(
		log.entries.map((entry) => entry.parameters.value),
		["4713"],
	);
});

QUnit.test("a dialog in front has the scans for itself", async (assert) => {
	const { log } = create();
	const dialog = new Dialog({ title: "Goods receipt" });
	const own = new ScanListener();
	const ownLog = new EventLog().listen(own, "scan");

	dialog.addDependent(own);
	dialog.open();
	try {
		await waitFor(() => dialog.isOpen() && Boolean(dialog.getDomRef()), "no dialog");
		scan("4711");
		assert.strictEqual(log.count("scan"), 0, "the page is behind it");
		assert.strictEqual(ownLog.count("scan"), 1);

		dialog.close();
		await waitFor(() => !dialog.isOpen(), "the dialog did not close");
		scan("4712");
		assert.strictEqual(log.count("scan"), 1, "the page has them back");
		assert.strictEqual(ownLog.count("scan"), 1);
	} finally {
		dialog.destroy();
	}
});

QUnit.test("a shortcut is no scan", (assert) => {
	const { log } = create();

	clock += 1000;
	for (const key of ["a", "b", "c", "d"]) {
		keydown(document.body, key, { timeStamp: ++clock, ctrlKey: true });
	}
	keydown(document.body, "Enter", { timeStamp: ++clock });
	assert.strictEqual(log.count("scan"), 0);
});
