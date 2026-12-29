import Label from "sap/m/Label";
import Text from "sap/m/Text";
import type ResponsivePopover from "sap/m/ResponsivePopover";
import type VBox from "sap/m/VBox";
import type Control from "sap/ui/core/Control";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import Item from "sap/ui/core/Item";
import ListItem from "sap/ui/core/ListItem";
import Device from "sap/ui/Device";
import { ValueState } from "sap/ui/core/library";
import type Button from "ui5/touch/controls/Button";
import ComboBox from "ui5/touch/controls/ComboBox";
import type Input from "ui5/touch/controls/Input";
import Select from "ui5/touch/controls/Select";
import type Toolbar from "ui5/touch/controls/Toolbar";
import {
	cleanUp,
	commit,
	EventLog,
	keydown,
	place,
	placeInDialog,
	render,
	setLanguage,
	tap,
	type,
	wait,
	waitFor,
} from "./helpers";

function fruits(): Item[] {
	return [
		new Item({ key: "apple", text: "Apple" }),
		new Item({ key: "banana", text: "Banana" }),
		new Item({ key: "cherry", text: "Cherry" }),
	];
}

function popoverOf(control: Control): ResponsivePopover {
	return control.getAggregation("_popover") as ResponsivePopover;
}

/** the rows of the list of an open picker */
function rows(control: Control): Button[] {
	const list = popoverOf(control).getContent()[0] as VBox;

	return list.getItems().filter((item) => item.isA("ui5.touch.controls.Button")) as Button[];
}

function texts(control: Control): string[] {
	return rows(control).map((row) => row.getText());
}

/** the element the field says it has opened, null where there is none */
function listOf(control: Control): HTMLElement | null {
	const id = control.getFocusDomRef()?.getAttribute("aria-controls");

	return id ? document.getElementById(id) : null;
}

/** what a screen reader is told about the rows: the text, and whether it is selected */
function options(control: Control): [string | null, string | null][] {
	return [...(listOf(control)?.children ?? [])].map((row) => [
		row.getAttribute("role") === "option" ? row.textContent : `no option: ${row.outerHTML}`,
		row.getAttribute("aria-selected"),
	]);
}

/** the texts behind an attribute that lists ids, as a screen reader puts them together */
function named(element: Element | null | undefined, attribute = "aria-labelledby"): string {
	return (element?.getAttribute(attribute) ?? "")
		.split(" ")
		.map((id) => document.getElementById(id)?.textContent ?? "")
		.join(" ");
}

/** the text of the row that has the focus */
function focusedRow(): string | null {
	return document.activeElement?.getAttribute("role") === "option"
		? document.activeElement.textContent
		: null;
}

/** presses a key where the focus is, and says whether the browser may act on it as well */
function pressFocused(key: string): boolean {
	return !keydown(document.activeElement as Element, key).defaultPrevented;
}

/** four fruits, the third of which cannot be picked */
function fruitsWithGap(): Item[] {
	const items = [...fruits(), new Item({ key: "date", text: "Date" })];
	items[2].setEnabled(false);

	return items;
}

async function opened(control: Control): Promise<void> {
	await waitFor(() => Boolean(popoverOf(control)?.isOpen()), "the picker did not open");
}

/** waits until the rows can be seen, and get the focus - up to 1.130 that is after isOpen */
async function shown(control: Control): Promise<void> {
	await opened(control);
	await waitFor(
		() => Boolean(rows(control)[0].getDomRef()?.getClientRects().length),
		"the rows did not show",
	);
}

async function closed(control: Control): Promise<void> {
	await waitFor(() => !popoverOf(control)?.isOpen(), "the picker did not close");
}

/**
 * Runs the test as if on a phone: the picker takes the screen there. The
 * device is asked when the popover is made, so the control is made inside.
 */
async function onPhone(test: () => Promise<void> | void): Promise<void> {
	// read-only to an application, which is right; a test plays the device
	const system = Device.system as { phone: boolean; desktop: boolean };
	const { phone, desktop } = system;
	system.phone = true;
	// a dialog of UI5 puts the focus into a field on a desktop only
	system.desktop = false;

	try {
		await test();
	} finally {
		system.phone = phone;
		system.desktop = desktop;
	}
}

QUnit.module("Select", {
	afterEach: cleanUp,
});

QUnit.test("shows the selected item, or the first one where the key matches none", (assert) => {
	const select = place(new Select({ items: fruits(), selectedKey: "banana" }));
	const label = () => select.getDomRef("label")?.textContent;

	assert.strictEqual(label(), "Banana");

	select.setSelectedKey("nothing");
	render();

	assert.strictEqual(label(), "Apple", "forceSelection steps in");
	assert.strictEqual(select.getSelectedKey(), "apple", "and the key follows");
});

QUnit.test("without forceSelection nothing is selected", (assert) => {
	const select = place(
		new Select({ items: fruits(), selectedKey: "nothing", forceSelection: false }),
	);

	assert.strictEqual(select.getSelectedItem(), null);
	assert.strictEqual(select.getDomRef("label")?.textContent, "");
});

QUnit.test("a tap opens the list, a row picks the item and closes it", async (assert) => {
	const select = place(new Select({ items: fruits() }));
	const log = new EventLog().listen(select, "change");

	tap(select.getDomRef("frame") as HTMLElement);
	await opened(select);

	assert.deepEqual(texts(select), ["Apple", "Banana", "Cherry"]);
	assert.ok(rows(select)[0].hasStyleClass("sizedPickerItemSelected"), "the selected item is marked");

	rows(select)[2].firePress();
	await closed(select);

	assert.strictEqual(select.getSelectedKey(), "cherry");
	assert.strictEqual(log.count("change"), 1);
	assert.strictEqual(log.last("change")?.selectedKey, "cherry");
});

QUnit.test("picking the item that is selected changes nothing", async (assert) => {
	const select = place(new Select({ items: fruits(), selectedKey: "apple" }));
	const log = new EventLog().listen(select, "change");

	tap(select.getDomRef("frame") as HTMLElement);
	await opened(select);
	rows(select)[0].firePress();
	await closed(select);

	assert.strictEqual(log.count("change"), 0);
});

QUnit.test("Enter and Space open the list too", async (assert) => {
	const select = place(new Select({ items: fruits() }));

	keydown(select.getDomRef("frame") as HTMLElement, "Enter");
	await opened(select);
	popoverOf(select).close();
	await closed(select);

	keydown(select.getDomRef("frame") as HTMLElement, " ");
	await opened(select);
	assert.ok(true, "opened by both keys");
});

QUnit.test("a disabled or read-only select stays closed", async (assert) => {
	const disabled = place(new Select({ items: fruits(), enabled: false }));
	const readOnly = place(new Select({ items: fruits(), editable: false }));

	tap(disabled.getDomRef("frame") as HTMLElement);
	tap(readOnly.getDomRef("frame") as HTMLElement);
	await new Promise((resolve) => setTimeout(resolve, 300));

	assert.notOk(popoverOf(disabled)?.isOpen());
	assert.notOk(popoverOf(readOnly)?.isOpen());
	assert.strictEqual(readOnly.getDomRef("arrow"), null, "a read-only select has no arrow");
});

QUnit.test("the field says whether the list is open, also after a rendering", async (assert) => {
	const select = place(new Select({ items: fruits() }));
	const expanded = () => select.getFocusDomRef()?.getAttribute("aria-expanded");

	assert.strictEqual(expanded(), "false");

	tap(select.getDomRef("frame") as HTMLElement);
	await opened(select);
	assert.strictEqual(expanded(), "true");

	select.setWidth("20rem");
	render();
	assert.strictEqual(expanded(), "true", "a rendering while it is open keeps it");
	assert.ok(select.getDomRef("frame")?.classList.contains("sizedSelectExpanded"));

	popoverOf(select).close();
	await closed(select);
	assert.strictEqual(expanded(), "false");
});

QUnit.test("an item that is not enabled cannot be picked", async (assert) => {
	const items = fruits();
	items[1].setEnabled(false);
	const select = place(new Select({ items: items }));

	tap(select.getDomRef("frame") as HTMLElement);
	await opened(select);

	assert.deepEqual(
		rows(select).map((row) => row.getEnabled()),
		[true, false, true],
	);
});

QUnit.test("on a phone the list brings a bar with a title and a way back, made anew for every opening", async (assert) => {
	await onPhone(async () => {
		const select = place(new Select({ items: fruits() }));

		tap(select.getDomRef("frame") as HTMLElement);
		await opened(select);

		const header = popoverOf(select).getCustomHeader() as Toolbar;
		const [title, , cancel] = header.getContent() as [Text, Control, Button];
		assert.strictEqual(title.getText(), "Select", "the title falls back to the library's");
		assert.strictEqual(cancel.getText(), "Cancel");

		cancel.firePress();
		await closed(select);

		setLanguage("de");
		select.setPickerTitle("");
		tap(select.getDomRef("frame") as HTMLElement);
		await opened(select);

		assert.ok(header.isDestroyed(), "the bar of the last opening is gone");
		const [newTitle, , newCancel] = (popoverOf(select).getCustomHeader() as Toolbar).getContent() as [
			Text,
			Control,
			Button,
		];
		assert.strictEqual(newTitle.getText(), "Auswählen", "in the language of the app");
		assert.strictEqual(newCancel.getText(), "Abbrechen");
		popoverOf(select).close();
		await closed(select);
	});
});

QUnit.test("a screen reader finds a list of options and hears which one is selected", async (assert) => {
	const select = place(new Select("fruit", { items: fruitsWithGap(), selectedKey: "banana" }));
	place(new Label({ text: "Fruit", labelFor: "fruit" }));
	render();

	assert.strictEqual(listOf(select), null, "a closed select refers to nothing");

	tap(select.getDomRef("frame") as HTMLElement);
	await opened(select);

	assert.strictEqual(listOf(select)?.getAttribute("role"), "listbox", "the field refers to the list");
	assert.deepEqual(options(select), [
		["Apple", "false"],
		["Banana", "true"],
		["Cherry", "false"],
		["Date", "false"],
	]);
	assert.strictEqual(named(listOf(select)), "Fruit", "the list is named like the field");
	assert.strictEqual(
		named(listOf(select)?.closest("[role=dialog]")),
		"Select",
		"and the popover says what it is for",
	);

	popoverOf(select).close();
	await closed(select);
	assert.strictEqual(listOf(select), null);
	assert.notOk(select.getFocusDomRef()?.hasAttribute("aria-controls"));
});

QUnit.test("the list of a select without a label has a name as well", async (assert) => {
	const select = place(new Select({ items: fruits() }));

	tap(select.getDomRef("frame") as HTMLElement);
	await opened(select);

	assert.strictEqual(named(listOf(select)), "Select");
});

QUnit.test("the arrow keys move the focus over the rows, and only what can be picked gets it", async (assert) => {
	const select = place(new Select({ items: fruitsWithGap(), selectedKey: "banana" }));

	select.focus();
	pressFocused("Enter");
	await opened(select);
	await waitFor(() => focusedRow() !== null, "no row has the focus");
	assert.strictEqual(focusedRow(), "Banana");

	assert.notOk(pressFocused("ArrowDown"), "the list does not scroll away under the focus");
	assert.strictEqual(focusedRow(), "Date", "past the one that is not enabled");
	pressFocused("ArrowDown");
	assert.strictEqual(focusedRow(), "Date", "the last one is the end");
	pressFocused("ArrowUp");
	assert.strictEqual(focusedRow(), "Banana");
	pressFocused("Home");
	assert.strictEqual(focusedRow(), "Apple");
	pressFocused("ArrowUp");
	assert.strictEqual(focusedRow(), "Apple", "the first one is the other end");
	pressFocused("End");
	assert.strictEqual(focusedRow(), "Date");

	assert.ok(pressFocused("Tab"), "the Tab key is left to the browser");
	assert.strictEqual(select.getSelectedKey(), "banana", "nothing is picked on the way");
});

/** the row that has the focus once the list is open and has come to rest */
async function startRow(select: Select, open: () => void): Promise<string | null> {
	open();
	await opened(select);
	await waitFor(() => focusedRow() !== null, "no row has the focus");
	// what the popover does after it has opened must not take it away again
	await wait(400);

	return focusedRow();
}

async function close(control: Control): Promise<void> {
	popoverOf(control).close();
	await closed(control);
}

QUnit.test("the list opens on the selected row, however it is opened", async (assert) => {
	const select = place(new Select({ items: fruits(), selectedKey: "cherry" }));
	const frame = select.getDomRef("frame") as HTMLElement;

	const ways: [string, () => void][] = [
		["a tap", () => tap(frame)],
		["Enter", () => keydown(frame, "Enter")],
		["Space", () => keydown(frame, " ")],
		["Arrow Down", () => keydown(frame, "ArrowDown")],
	];
	for (const [way, open] of ways) {
		assert.strictEqual(await startRow(select, open), "Cherry", way);
		await close(select);
	}

	select.setSelectedKey("banana");
	assert.strictEqual(await startRow(select, () => tap(frame)), "Banana", "the one of the moment");
});

QUnit.test("Enter twice leaves the value as it is", async (assert) => {
	const select = place(new Select({ items: fruits(), selectedKey: "cherry" }));
	const log = new EventLog().listen(select, "change");

	await startRow(select, () => keydown(select.getDomRef("frame") as HTMLElement, "Enter"));
	// what a browser makes of Enter on a button
	(document.activeElement as HTMLElement).click();
	await closed(select);

	assert.strictEqual(select.getSelectedKey(), "cherry");
	assert.strictEqual(log.count("change"), 0);
});

QUnit.test("the key that opens the list does not press the row that gets the focus", async (assert) => {
	const select = place(new Select({ items: fruits(), selectedKey: "cherry" }));
	const frame = select.getDomRef("frame") as HTMLElement;

	// on some releases the row has the focus before the browser is done with the
	// key, and a button is pressed by what is left of it
	for (const key of ["Enter", " ", "ArrowDown"]) {
		assert.ok(keydown(frame, key).defaultPrevented, `"${key}"`);
		await opened(select);
		await close(select);
	}
});

QUnit.test("a row that is reached while the list comes up keeps the focus", async (assert) => {
	const select = place(new Select({ items: fruits(), selectedKey: "apple" }));

	tap(select.getDomRef("frame") as HTMLElement);
	await waitFor(() => focusedRow() !== null, "no row has the focus");
	pressFocused("ArrowDown");
	// the popover gives the focus out once more when it is done, on the
	// releases that have done so before as well
	await wait(400);
	assert.strictEqual(focusedRow(), "Banana");
	await close(select);

	assert.strictEqual(
		await startRow(select, () => tap(select.getDomRef("frame") as HTMLElement)),
		"Apple",
		"the next time it is the selected row again",
	);
});

QUnit.test("without a selected row that can be picked the list opens on the first that can", async (assert) => {
	const nothing = place(
		new Select({ items: fruits(), selectedKey: "nothing", forceSelection: false }),
	);
	const tapOn = (select: Select) => () => tap(select.getDomRef("frame") as HTMLElement);

	assert.strictEqual(await startRow(nothing, tapOn(nothing)), "Apple", "nothing is selected");
	await close(nothing);

	const items = fruits();
	items[0].setEnabled(false);
	const disabled = place(new Select({ items: items, selectedKey: "apple" }));

	assert.strictEqual(await startRow(disabled, tapOn(disabled)), "Banana", "it is not enabled");
	await close(disabled);

	const none = place(new Select());
	tapOn(none)();
	await opened(none);
	assert.deepEqual(rows(none), [], "a list without rows opens as well");
});

/** Opens a list of 200 rows with the 150th selected, and says where that one is. */
async function openLongList(assert: Assert): Promise<void> {
	const items = Array.from(
		{ length: 200 },
		(_, index) => new Item({ key: String(index), text: `Entry ${index}` }),
	);
	const select = place(new Select({ items: items, selectedKey: "150" }));

	assert.strictEqual(
		await startRow(select, () => tap(select.getDomRef("frame") as HTMLElement)),
		"Entry 150",
	);

	const row = (document.activeElement as HTMLElement).getBoundingClientRect();
	const middle = document.elementFromPoint(row.left + row.width / 2, row.top + row.height / 2);
	assert.ok(document.activeElement?.contains(middle), "it is scrolled to, and nothing covers it");
	await close(select);
}

QUnit.test("a long list opens where the selected row is", openLongList);

QUnit.test("on a phone the list opens on the selected row as well", async (assert) => {
	await onPhone(async () => {
		await openLongList(assert);

		const select = place(
			new Select({ items: fruits(), selectedKey: "nothing", forceSelection: false }),
		);
		assert.strictEqual(
			await startRow(select, () => tap(select.getDomRef("frame") as HTMLElement)),
			"Apple",
			"and on the first one where none is selected",
		);
		await close(select);
	});
});

QUnit.module("ComboBox", {
	afterEach: cleanUp,
});

function field(comboBox: ComboBox): HTMLInputElement {
	return comboBox.getDomRef("inner") as HTMLInputElement;
}

/** the native field the open picker of a phone is typed into */
function pickerField(comboBox: ComboBox): HTMLInputElement {
	const input = (popoverOf(comboBox).getSubHeader() as Toolbar).getContent()[0] as Input;

	return input.getFocusDomRef() as HTMLInputElement;
}

QUnit.test("a key puts the text of its item into the field", (assert) => {
	const comboBox = place(new ComboBox({ items: fruits(), selectedKey: "cherry" }));

	assert.strictEqual(comboBox.getValue(), "Cherry", "also when the key came before the items");
	assert.strictEqual(field(comboBox).value, "Cherry");

	comboBox.setSelectedKey("banana");

	assert.strictEqual(field(comboBox).value, "Banana", "without a rendering");
	assert.strictEqual(comboBox.getFocusDomRef(), field(comboBox));
	assert.strictEqual(comboBox.getIdForLabel(), field(comboBox).id);
});

QUnit.test("the item of a value is found whatever its case", (assert) => {
	const comboBox = place(new ComboBox({ items: fruits(), value: "bANANA" }));

	assert.strictEqual(comboBox.getSelectedItem()?.getKey(), "banana");

	comboBox.setValue("Banan");
	assert.strictEqual(comboBox.getSelectedItem(), null, "free text has no item");
});

QUnit.test("typing opens the list with the matching items", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));

	type(field(comboBox), "an");
	await opened(comboBox);

	assert.deepEqual(texts(comboBox), ["Banana"], "matched anywhere, whatever the case");

	type(field(comboBox), "xyz");
	const list = popoverOf(comboBox).getContent()[0] as VBox;
	assert.strictEqual(
		(list.getItems()[0] as Text).getText(),
		"No matching entry",
		"and says so when nothing matches",
	);

	type(field(comboBox), "cherry");
	assert.deepEqual(texts(comboBox), ["Apple", "Banana", "Cherry"], "an exact match shows them all");
	assert.strictEqual(comboBox.getSelectedKey(), "cherry", "and selects its item");
});

QUnit.test("picking a row takes its item over and reports it", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));
	const log = new EventLog().listen(comboBox, "selectionChange", "change");

	tap(comboBox.getDomRef("arrow") as HTMLElement);
	await opened(comboBox);
	rows(comboBox)[1].firePress();
	await closed(comboBox);

	assert.strictEqual(comboBox.getValue(), "Banana");
	assert.strictEqual(comboBox.getSelectedKey(), "banana");
	assert.deepEqual(log.names(), ["selectionChange", "change"]);
	assert.strictEqual(log.last("change")?.selectedKey, "banana");

	tap(comboBox.getDomRef("arrow") as HTMLElement);
	await opened(comboBox);
	rows(comboBox)[1].firePress();
	await closed(comboBox);

	assert.deepEqual(
		log.names(),
		["selectionChange", "change", "selectionChange"],
		"picking it again is a selection, but no change",
	);
});

QUnit.test("Enter commits what was typed once, the change of the browser after it is not reported again", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));
	const log = new EventLog().listen(comboBox, "change");

	type(field(comboBox), "Kiwi");
	await opened(comboBox);
	keydown(field(comboBox), "Enter");
	commit(field(comboBox));
	await closed(comboBox);

	assert.strictEqual(log.count("change"), 1);
	assert.deepEqual(log.last("change"), {
		value: "Kiwi",
		selectedKey: "",
		selectedItem: undefined,
	});
});

QUnit.test("the change of the browser names the item of the value", (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));
	const log = new EventLog().listen(comboBox, "change");

	type(field(comboBox), "apple");
	commit(field(comboBox));

	assert.strictEqual(log.last("change")?.selectedKey, "apple");
	assert.strictEqual(comboBox.getSelectedKey(), "apple");
});

QUnit.test("the arrow opens and closes the whole list", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits(), value: "Apple" }));
	const arrow = comboBox.getDomRef("arrow") as HTMLElement;

	tap(arrow);
	await opened(comboBox);
	assert.deepEqual(texts(comboBox), ["Apple", "Banana", "Cherry"]);
	assert.strictEqual(field(comboBox).getAttribute("aria-expanded"), "true");

	comboBox.setValueState(ValueState.Error);
	render();
	assert.strictEqual(
		field(comboBox).getAttribute("aria-expanded"),
		"true",
		"a rendering while it is open keeps the state",
	);

	tap(arrow);
	await closed(comboBox);
	assert.strictEqual(field(comboBox).getAttribute("aria-expanded"), "false");
});

QUnit.test("a tap into the text leaves the list closed", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));

	tap(field(comboBox));
	await new Promise((resolve) => setTimeout(resolve, 300));

	assert.notOk(popoverOf(comboBox)?.isOpen());
});

QUnit.test("the second value of an item stands at the end of its row", async (assert) => {
	const comboBox = place(
		new ComboBox({
			showSecondaryValues: true,
			items: [
				new ListItem({ key: "de", text: "Germany", additionalText: "DE" }),
				new Item({ key: "fr", text: "France" }),
			],
		}),
	);

	tap(comboBox.getDomRef("arrow") as HTMLElement);
	await opened(comboBox);
	const [germany, france] = rows(comboBox);

	assert.ok(germany.hasStyleClass("sizedPickerItemSecondary"));
	assert.strictEqual(
		(germany.getDomRef() as HTMLElement).style.getPropertyValue("--sized-picker-secondary-text"),
		'"DE"',
	);
	assert.notOk(france.hasStyleClass("sizedPickerItemSecondary"), "a plain item has none");
});

QUnit.test("on a phone the list brings a field to type in, and reports the change when it closes", async (assert) => {
	await onPhone(async () => {
		const comboBox = place(new ComboBox({ items: fruits() }));
		const log = new EventLog().listen(comboBox, "change");

		tap(comboBox.getDomRef("arrow") as HTMLElement);
		await opened(comboBox);

		const popover = popoverOf(comboBox);
		const header = popover.getCustomHeader() as Toolbar;
		const filter = popover.getSubHeader() as Toolbar;
		const input = filter.getContent()[0] as Input;
		const ok = header.getContent()[2] as Button;

		assert.strictEqual(ok.getText(), "OK");

		input.fireLiveChange({ value: "ch" });
		assert.deepEqual(texts(comboBox), ["Cherry"], "what is typed there filters the list");
		assert.strictEqual(log.count("change"), 0, "and is no change yet");

		ok.firePress();
		await closed(comboBox);

		assert.strictEqual(log.count("change"), 1, "closing reports it");
		assert.strictEqual(comboBox.getValue(), "ch");

		tap(comboBox.getDomRef("arrow") as HTMLElement);
		await opened(comboBox);

		assert.ok(header.isDestroyed() && filter.isDestroyed(), "the bars of the last opening are gone");
		popover.close();
		await closed(comboBox);
		assert.strictEqual(log.count("change"), 1, "an unchanged value is not reported again");
	});
});

QUnit.test("on a phone a tap into the field opens the whole list, as there is nothing to type in behind it", async (assert) => {
	await onPhone(async () => {
		const comboBox = place(new ComboBox({ items: fruits(), value: "ch" }));
		const log = new EventLog().listen(comboBox, "change");

		tap(field(comboBox));
		await opened(comboBox);

		assert.deepEqual(texts(comboBox), ["Apple", "Banana", "Cherry"]);
		await waitFor(
			() => popoverOf(comboBox).getDomRef()?.contains(document.activeElement) ?? false,
			"the focus did not get into the picker",
		);
		assert.notStrictEqual(
			document.activeElement,
			pickerField(comboBox),
			"the keyboard of the device does not come up over the list",
		);

		tap(field(comboBox));
		assert.ok(popoverOf(comboBox).isOpen(), "a second tap does not close it");

		await close(comboBox);
		assert.strictEqual(log.count("change"), 0);
	});
});

QUnit.test("on a phone what is typed into the field itself stays there", async (assert) => {
	await onPhone(() => {
		const comboBox = place(new ComboBox({ items: fruits() }));
		const log = new EventLog().listen(comboBox, "change");

		// a label or the Tab key gets the focus here without a tap
		field(comboBox).focus();
		type(field(comboBox), "c");
		type(field(comboBox), "ch");

		assert.notOk(popoverOf(comboBox)?.isOpen(), "no picker takes the focus after the first letter");
		assert.strictEqual(document.activeElement, field(comboBox));
		assert.strictEqual(comboBox.getValue(), "ch");
		assert.strictEqual(log.count("change"), 0, "half a word is no change");

		commit(field(comboBox));
		assert.strictEqual(log.count("change"), 1, "it is one like in every other field");
		assert.strictEqual(log.last("change")?.value, "ch");
	});
});

QUnit.test("on a phone what was typed is not reported when the picker opens over it", async (assert) => {
	await onPhone(async () => {
		const comboBox = place(new ComboBox({ items: fruits() }));
		const log = new EventLog().listen(comboBox, "change");

		field(comboBox).focus();
		type(field(comboBox), "ch");
		tap(field(comboBox));
		// the browser reports the field the focus has left
		commit(field(comboBox));
		await shown(comboBox);

		assert.strictEqual(pickerField(comboBox).value, "ch", "the picker goes on with it");
		assert.strictEqual(log.count("change"), 0);

		rows(comboBox)[2].firePress();
		await closed(comboBox);

		assert.strictEqual(log.count("change"), 1, "what is picked is the change");
		assert.strictEqual(log.last("change")?.value, "Cherry");
	});
});

QUnit.test("on a phone the arrow key opens the list, and it stays open", async (assert) => {
	await onPhone(async () => {
		const comboBox = place(new ComboBox({ items: fruits() }));
		const log = new EventLog().listen(comboBox, "change");

		// without the focus in the field there is none to be taken from it
		field(comboBox).focus();
		keydown(field(comboBox), "ArrowDown");
		await opened(comboBox);
		await waitFor(
			() => popoverOf(comboBox).getDomRef()?.contains(document.activeElement) ?? false,
			"the focus did not get into the picker",
		);

		assert.ok(popoverOf(comboBox).isOpen());
		assert.strictEqual(field(comboBox).getAttribute("aria-expanded"), "true");

		await close(comboBox);
		assert.strictEqual(log.count("change"), 0, "nothing was typed or picked");
	});
});

QUnit.test("Escape closes the list, and what was typed stays without being reported", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));
	const log = new EventLog().listen(comboBox, "change");

	field(comboBox).focus();
	type(field(comboBox), "an");
	await shown(comboBox);
	assert.ok(keydown(field(comboBox), "Escape").defaultPrevented, "the key is used up");
	await closed(comboBox);

	assert.strictEqual(comboBox.getValue(), "an");
	assert.strictEqual(field(comboBox).value, "an");
	assert.strictEqual(document.activeElement, field(comboBox), "the focus stays in the field");
	assert.strictEqual(log.count("change"), 0);
	assert.notOk(keydown(field(comboBox), "Escape").defaultPrevented, "a closed list needs no key");
});

QUnit.test("Escape closes the list before the dialog the field is in", async (assert) => {
	const comboBox = new ComboBox({ items: fruits() });
	const dialog = await placeInDialog(comboBox);
	// isOpen still says yes while the dialog is on its way out
	const log = new EventLog().listen(dialog, "beforeClose");

	field(comboBox).focus();
	keydown(field(comboBox), "ArrowDown");
	await shown(comboBox);

	keydown(field(comboBox), "Escape");
	await closed(comboBox);
	assert.strictEqual(log.count("beforeClose"), 0, "the first one is for the list");

	keydown(field(comboBox), "Escape");
	assert.strictEqual(log.count("beforeClose"), 1, "the second one is for the dialog");
	await waitFor(() => !dialog.isOpen(), "the dialog did not close");
});

for (const [name, init] of [
	["Tab", {}],
	["Shift+Tab", { shiftKey: true }],
] as [string, KeyboardEventInit][]) {
	QUnit.test(`${name} closes the list and does not lead into it`, async (assert) => {
		const comboBox = place(new ComboBox({ items: fruits() }));
		const next = place(new ComboBox());
		const log = new EventLog().listen(comboBox, "change");
		/** what the browser does where the list is the next thing on the page */
		const enterList = () => {
			popoverOf(comboBox).getDomRef()?.querySelector<HTMLElement>("[tabindex]")?.focus();
		};

		field(comboBox).focus();
		type(field(comboBox), "an");
		await shown(comboBox);

		assert.notOk(
			keydown(field(comboBox), "Tab", init).defaultPrevented,
			"where the focus goes is up to the browser",
		);
		enterList();
		assert.strictEqual(document.activeElement, field(comboBox), "but not into the list");

		field(next).focus();
		await closed(comboBox);
		await waitFor(() => !comboBox.getDomRef()?.querySelector("[aria-expanded=true]"), "it shows as open");

		assert.strictEqual(document.activeElement, field(next), "the focus stays where it went");
		assert.deepEqual(
			log.entries.map((entry) => entry.parameters.value),
			["an"],
			"what was typed is reported, once",
		);

		keydown(field(comboBox), "ArrowDown");
		await shown(comboBox);
		rows(comboBox)[1].focus();
		assert.strictEqual(focusedRow(), "Banana", "the next time the list can be used again");
		await close(comboBox);
	});
}

/** the text of the row the field says is the active one */
function activeRow(comboBox: ComboBox): string {
	return named(field(comboBox), "aria-activedescendant");
}

QUnit.test("the field refers to the list of options, also after it was filtered", async (assert) => {
	const comboBox = place(new ComboBox("fruits", { items: fruits(), selectedKey: "banana" }));
	place(new Label({ text: "Fruit", labelFor: "fruits" }));
	render();

	assert.strictEqual(field(comboBox).getAttribute("aria-autocomplete"), "list");

	tap(comboBox.getDomRef("arrow") as HTMLElement);
	await opened(comboBox);

	const list = listOf(comboBox);
	assert.strictEqual(list?.getAttribute("role"), "listbox");
	assert.strictEqual(named(list), "Fruit");
	assert.deepEqual(options(comboBox), [
		["Apple", "false"],
		["Banana", "true"],
		["Cherry", "false"],
	]);
	assert.strictEqual(
		list?.closest("[role=dialog]")?.getAttribute("aria-modal"),
		"false",
		"the field outside of the popover has the focus, so the popover does not claim it",
	);

	type(field(comboBox), "ch");
	render();
	assert.deepEqual(options(comboBox), [["Cherry", "false"]], "the list of the moment");

	comboBox.setWidth("20rem");
	render();
	assert.deepEqual(options(comboBox), [["Cherry", "false"]], "a rendering of the field keeps it");
});

QUnit.test("the arrow keys name the active row, the focus stays in the field", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruitsWithGap() }));
	const log = new EventLog().listen(comboBox, "selectionChange", "change");

	field(comboBox).focus();
	pressFocused("ArrowDown");
	await opened(comboBox);
	assert.strictEqual(activeRow(comboBox), "", "the first key opens the list");

	assert.notOk(pressFocused("ArrowDown"), "the caret stays where it is");
	assert.strictEqual(activeRow(comboBox), "Apple");
	assert.ok(rows(comboBox)[0].hasStyleClass("sizedPickerItemActive"), "and it can be seen");
	pressFocused("ArrowDown");
	pressFocused("ArrowDown");
	assert.strictEqual(activeRow(comboBox), "Date", "past the one that is not enabled");
	pressFocused("ArrowDown");
	assert.strictEqual(activeRow(comboBox), "Date", "the last one is the end");
	pressFocused("ArrowUp");
	assert.strictEqual(activeRow(comboBox), "Banana");
	assert.deepEqual(
		rows(comboBox).map((row) => row.hasStyleClass("sizedPickerItemActive")),
		[false, true, false, false],
		"one row at a time",
	);
	assert.strictEqual(document.activeElement, field(comboBox));
	assert.ok(pressFocused("Home"), "the keys of the caret are left to it");

	comboBox.setWidth("20rem");
	render();
	assert.strictEqual(activeRow(comboBox), "Banana", "a rendering of the field keeps it");
	assert.strictEqual(comboBox.getValue(), "", "nothing is picked on the way");

	pressFocused("Enter");
	pressFocused("Enter");
	await closed(comboBox);
	assert.strictEqual(comboBox.getSelectedKey(), "banana", "Enter picks the active row");
	assert.deepEqual(log.names(), ["selectionChange", "change"], "once");
	assert.notOk(field(comboBox).hasAttribute("aria-activedescendant"));
});

QUnit.test("the arrow keys start at the selected row", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits(), selectedKey: "banana" }));

	field(comboBox).focus();
	pressFocused("ArrowDown");
	await opened(comboBox);
	pressFocused("ArrowDown");
	assert.strictEqual(activeRow(comboBox), "Cherry");

	popoverOf(comboBox).close();
	await closed(comboBox);
	assert.notOk(field(comboBox).hasAttribute("aria-activedescendant"), "a closed list has no active row");

	pressFocused("ArrowDown");
	await opened(comboBox);
	pressFocused("ArrowUp");
	assert.strictEqual(activeRow(comboBox), "Apple");
});

QUnit.test("typing gives the active row up, and Enter commits what was typed", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));
	const log = new EventLog().listen(comboBox, "selectionChange", "change");

	field(comboBox).focus();
	type(field(comboBox), "an");
	await opened(comboBox);
	pressFocused("ArrowDown");
	assert.strictEqual(activeRow(comboBox), "Banana");

	type(field(comboBox), "a");
	assert.notOk(field(comboBox).hasAttribute("aria-activedescendant"));

	pressFocused("Enter");
	await closed(comboBox);
	assert.strictEqual(comboBox.getValue(), "a");
	assert.deepEqual(log.names(), ["change"]);
});

QUnit.test("a row that gets the focus itself takes the place of the active one", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));

	field(comboBox).focus();
	pressFocused("ArrowDown");
	await opened(comboBox);
	pressFocused("ArrowDown");

	// a popover that is still opening does not hand out the focus yet
	await waitFor(() => {
		rows(comboBox)[1].focus();
		return focusedRow() === "Banana";
	}, "the row did not take the focus");
	assert.notOk(field(comboBox).hasAttribute("aria-activedescendant"));
	assert.notOk(rows(comboBox)[0].hasStyleClass("sizedPickerItemActive"));

	pressFocused("ArrowDown");
	assert.strictEqual(focusedRow(), "Cherry", "and the arrow keys go on from there");
	assert.ok(popoverOf(comboBox).isOpen());
});

QUnit.test("a screen reader hears that nothing matches", async (assert) => {
	const comboBox = place(new ComboBox({ items: fruits() }));
	const message = InvisibleMessage.getInstance();
	const announced: string[] = [];
	message.announce = (text) => {
		announced.push(text);
	};

	try {
		type(field(comboBox), "an");
		await opened(comboBox);
		assert.deepEqual(announced, []);

		type(field(comboBox), "xy");
		type(field(comboBox), "xyz");
		assert.deepEqual(announced, ["No matching entry"], "once, not with every key");
		render();
		assert.ok(listOf(comboBox), "the field still refers to what is open");
		assert.notOk(listOf(comboBox)?.hasAttribute("role"), "which is no list without a row");
		pressFocused("ArrowDown");

		type(field(comboBox), "an");
		type(field(comboBox), "xy");
		assert.strictEqual(announced.length, 2, "and again after there was something");
	} finally {
		// the one of the class is back once the one of the test is gone
		delete (message as Partial<InvisibleMessage>).announce;
	}
});

QUnit.test("the field of a phone picker is named like the one it stands in for", async (assert) => {
	await onPhone(async () => {
		const comboBox = place(new ComboBox("phoneFruit", { items: fruits(), selectedKey: "banana" }));
		place(new Label({ text: "Fruit", labelFor: "phoneFruit" }));
		render();

		tap(comboBox.getDomRef("arrow") as HTMLElement);
		await opened(comboBox);

		const [input] = (popoverOf(comboBox).getSubHeader() as Toolbar).getContent();
		assert.strictEqual(named(input.getFocusDomRef()), "Fruit");
		assert.strictEqual(named(listOf(comboBox)), "Fruit");
		assert.deepEqual(options(comboBox)[1], ["Banana", "true"]);

		popoverOf(comboBox).close();
		await closed(comboBox);
	});
});
