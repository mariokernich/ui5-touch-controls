/**
 * Puts into the controls what nobody thinks of while building them: names
 * that do not fit, other scripts, text that looks like code, nothing at all.
 */

const { open, settle } = require("./page");

/** the room of a phone, with a margin */
const ROOM = 288;

const CONTENTS = {
	"a long word": "Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichenverleihungsurkunde",
	"a long sentence":
		"The delivery that was announced for this morning has not arrived at the warehouse, so please call the haulier before the next one is booked",
	emoji: "👩🏽‍🔧🚛📦 Wareneingang 🏳️‍🌈 ✅",
	Arabic: "تأكيد استلام البضائع في المستودع الرئيسي رقم ١٢٣",
	Japanese: "倉庫での入荷を確認してから次の作業に進んでください",
	"text that looks like code": '<b onclick="alert(1)">{0} &amp; {/path} \\ %20</b>',
	"nothing at all": "",
};

/** the controls that show a text, and how each of them is given one */
const CONTROLS = {
	Button: "(C, text) => new C.Button({ text, icon: 'sap-icon://accept', size: 'XL' })",
	HoldButton: "(C, text) => new C.HoldButton({ text, icon: 'sap-icon://delete', size: 'XL' })",
	CheckBox: "(C, text) => new C.CheckBox({ text, size: 'XL' })",
	"CheckBox that wraps": "(C, text) => new C.CheckBox({ text, wrapping: true, size: 'XL' })",
	RadioButton: "(C, text) => new C.RadioButton({ text, size: 'XL' })",
	Label: "(C, text) => new C.Label({ text, required: true, size: 'XL' })",
	"Label that wraps": "(C, text) => new C.Label({ text, wrapping: true, size: 'XL' })",
	Text: "(C, text) => new C.Text({ text, size: 'XL' })",
	Link: "(C, text) => new C.Link({ text, wrapping: true, size: 'XL' })",
	SegmentedButton:
		"(C, text) => new C.SegmentedButton({ size: 'XL', width: '100%', items: [new C.SegmentedButtonItem({ key: 'a', text }), new C.SegmentedButtonItem({ key: 'b', text })] })",
	Select: "(C, text) => new C.Select({ size: 'XL', width: '100%', items: [new C.Item({ key: 'a', text })] })",
	ComboBox: "(C, text) => new C.ComboBox({ size: 'XL', width: '100%', value: text })",
	Input: "(C, text) => new C.Input({ size: 'XL', width: '100%', value: text, placeholder: text })",
	"Input with an error": "(C, text) => new C.Input({ size: 'XL', width: '100%', valueState: 'Error', valueStateText: text })",
	"PinInput with an error": "(C, text) => new C.PinInput({ size: 'XL', valueState: 'Error', valueStateText: text })",
	"StepInput with an error": "(C, text) => new C.StepInput({ size: 'XL', valueState: 'Error', valueStateText: text })",
	TextArea: "(C, text) => new C.TextArea({ size: 'XL', width: '100%', value: text })",
	OverflowToolbar:
		"(C, text) => new C.OverflowToolbar({ size: 'XL', content: [new C.Button({ text, size: 'XL' }), new C.Button({ text, size: 'XL' })] })",
};

/** Builds every control with this text and says which of them it is too much for. */
function tryContent(text) {
	return browser.execute(
		async (content, builders, room) => {
			const names = [
				"Button", "HoldButton", "CheckBox", "RadioButton", "Label", "Text", "Link", "SegmentedButton",
				"SegmentedButtonItem", "Select", "ComboBox", "Input", "PinInput", "StepInput", "TextArea", "OverflowToolbar",
			];
			const [ManagedObject, Item, ...classes] = await new Promise((resolve, reject) => {
				sap.ui.require(
					["sap/ui/base/ManagedObject", "sap/ui/core/Item", ...names.map((name) => `ui5/touch/controls/${name}`)],
					(...modules) => resolve(modules),
					reject,
				);
			});
			const C = { Item, ...Object.fromEntries(names.map((name, index) => [name, classes[index]])) };
			const host = document.createElement("div");
			host.id = "touchLookHost";
			host.className = "sapUiBody";
			host.style.cssText = `position:absolute;top:0;left:0;width:${room}px;z-index:1000`;
			document.body.append(host);
			const found = [];

			for (const [name, source] of Object.entries(builders)) {
				// in braces a text would be taken for a binding, which is what a
				// value from a model never is
				const placeholder = new Function(`return ${source}`)();
				const control = placeholder(C, ManagedObject.escapeSettingsValue(content));
				control.placeAt(host);
				sap.ui.getCore().applyChanges();
				await new Promise((done) => requestAnimationFrame(done));

				const root = control.getDomRef();
				if (!root) {
					found.push(`${name}: is not there`);
					control.destroy();
					continue;
				}
				const limit = host.getBoundingClientRect();
				for (const element of [root, ...root.querySelectorAll("*")]) {
					const box = element.getBoundingClientRect();
					if (box.width <= 1 || box.height <= 1 || box.right <= limit.right + 0.5) {
						continue;
					}
					let clip = element.parentElement;
					while (clip !== host && getComputedStyle(clip).overflowX === "visible") {
						clip = clip.parentElement;
					}
					if (clip === host) {
						found.push(`${name}: ${Math.round(box.width)} px wide in ${room} (${element.className})`);
						break;
					}
				}
				const written = [root.textContent, ...Array.from(root.querySelectorAll("input, textarea"), (field) => field.value)];
				// what does not fit into a toolbar is behind its button
				const overflows = name === "OverflowToolbar";
				if (content && !overflows && !written.some((part) => part.includes(content))) {
					found.push(`${name}: shows something else than the text`);
				}
				if (root.querySelector("b")) {
					found.push(`${name}: takes the text for markup`);
				}
				control.destroy();
			}
			host.remove();

			return found;
		},
		text,
		CONTROLS,
		ROOM,
	);
}

describe("the controls take", () => {
	before(async () => {
		await open({ width: 320 });
	});

	for (const [name, text] of Object.entries(CONTENTS)) {
		it(name, async () => {
			expect(await tryContent(text)).toEqual([]);
		});
	}

	it("a list of a thousand entries", async () => {
		const result = await browser.execute(async () => {
			const [Select, Item] = await new Promise((resolve, reject) => {
				sap.ui.require(["ui5/touch/controls/Select", "sap/ui/core/Item"], (...modules) => resolve(modules), reject);
			});
			const host = document.createElement("div");
			host.style.cssText = "position:absolute;top:0;left:0;z-index:1000";
			document.body.append(host);
			const select = new Select({
				size: "XL",
				items: Array.from({ length: 1000 }, (_, index) => new Item({ key: String(index), text: `Entry ${index}` })),
				selectedKey: "999",
			});
			select.placeAt(host);
			sap.ui.getCore().applyChanges();

			const start = performance.now();
			select.openPicker();
			const list = () => document.querySelectorAll(".sizedPickerItem");
			while (list().length < 1000 && performance.now() - start < 10000) {
				await new Promise((done) => requestAnimationFrame(done));
			}
			const time = performance.now() - start;
			const entries = list().length;
			select.destroy();
			host.remove();

			return { entries, quick: time < 3000, time: Math.round(time) };
		});

		expect({ entries: result.entries, quick: result.quick }).toEqual({ entries: 1000, quick: true });
		await settle();
	});
});
