import type Dialog from "sap/m/Dialog";
import type Link from "sap/m/Link";
import type Text from "sap/m/Text";
import type VBox from "sap/m/VBox";
import { ButtonType } from "sap/m/library";
import Element from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import type Button from "ui5/touch/controls/Button";
import type ComboBox from "ui5/touch/controls/ComboBox";
import type Input from "ui5/touch/controls/Input";
import type Label from "ui5/touch/controls/Label";
import type NumberPad from "ui5/touch/controls/NumberPad";
import type OverflowToolbar from "ui5/touch/controls/OverflowToolbar";
import DefaultSize from "ui5/touch/controls/DefaultSize";
import QuickDialog, { MessageAction } from "ui5/touch/controls/QuickDialog";
import { SizeMode } from "ui5/touch/controls/library";
import { cleanUp, keydown, setLanguage, waitFor } from "./helpers";

/** the dialogs there are, open or not */
function dialogs(): Dialog[] {
	return Element.registry.filter(
		(element) => element.getMetadata().getName() === "sap.m.Dialog",
	) as Dialog[];
}

/** waits for the dialog a call just opened - the newest one that is open */
async function openDialog(): Promise<Dialog> {
	let dialog: Dialog | undefined;

	await waitFor(() => {
		dialog = dialogs()
			.filter((candidate) => candidate.isOpen())
			.pop();
		return Boolean(dialog);
	}, "no dialog opened");

	return dialog as Dialog;
}

/**
 * The toolbar of actions: the footer of the dialog, or the end of its content
 * on UI5 before 1.110, where a dialog has no footer.
 */
function footer(dialog: Dialog): OverflowToolbar {
	return (
		typeof dialog.getFooter === "function"
			? dialog.getFooter()
			: dialog.getContent()[dialog.getContent().length - 1]
	) as OverflowToolbar;
}

function buttons(dialog: Dialog): Button[] {
	return footer(dialog)
		.getContent()
		.filter((control) => control.isA("ui5.touch.controls.Button")) as Button[];
}

function content(dialog: Dialog): VBox {
	return dialog.getContent()[0] as VBox;
}

async function gone(dialog: Dialog): Promise<void> {
	await waitFor(() => dialog.isDestroyed(), "the dialog was not destroyed");
}

QUnit.module("QuickDialog", {
	afterEach: () => {
		// a test that failed half way leaves its dialog open, and the next
		// one would find it instead of its own
		dialogs().forEach((dialog) => {
			dialog.destroy();
		});
		cleanUp();
	},
});

QUnit.test("show resolves with the action and destroys its dialog", async (assert) => {
	const before = dialogs().length;
	const result = QuickDialog.show({
		title: "Delete",
		message: "Really?",
		actions: [MessageAction.Delete, MessageAction.Cancel],
		emphasizedAction: MessageAction.Delete,
		buttonSize: SizeMode.XL,
	});
	const dialog = await openDialog();
	const [remove, cancel] = buttons(dialog);

	assert.strictEqual(dialog.getTitle(), "Delete");
	assert.strictEqual((content(dialog).getItems()[0] as Text).getText(), "Really?");
	assert.deepEqual([remove.getText(), cancel.getText()], ["Delete", "Cancel"]);
	assert.strictEqual(remove.getType(), ButtonType.Emphasized);
	assert.strictEqual(cancel.getType(), ButtonType.Default);
	assert.strictEqual(remove.getSize(), SizeMode.XL);

	remove.firePress();
	cancel.firePress();

	assert.strictEqual(await result, MessageAction.Delete, "the first action counts");
	await gone(dialog);
	assert.strictEqual(dialogs().length, before, "nothing is left behind");
});

QUnit.test("Escape rejects, and the dialog goes all the same", async (assert) => {
	const result = QuickDialog.show({ message: "Hello" });
	const dialog = await openDialog();

	keydown(dialog.getDomRef() as HTMLElement, "Escape");

	await result.then(
		() => assert.ok(false, "it should have been rejected"),
		(error: Error) => assert.strictEqual(error.message, "Dialog dismissed"),
	);
	await gone(dialog);
});

QUnit.test("the ready-made actions are named in the language of the app, own ones as written", async (assert) => {
	setLanguage("de");
	const result = QuickDialog.show({
		message: "Speichern?",
		actions: [MessageAction.Yes, MessageAction.No, "Later"],
		toolbarSpacer: true,
	});
	const dialog = await openDialog();

	assert.deepEqual(
		buttons(dialog).map((button) => button.getText()),
		["Ja", "Nein", "Later"],
	);
	assert.strictEqual(
		footer(dialog).getContent().length,
		5,
		"a spacer between every two of them",
	);

	buttons(dialog)[2].firePress();
	assert.strictEqual(await result, "Later");
	await gone(dialog);
});

QUnit.test("confirm is true for Yes, false for No", async (assert) => {
	const yes = QuickDialog.confirm({ message: "Leave?" });
	let dialog = await openDialog();
	assert.strictEqual(dialog.getIcon(), "sap-icon://question-mark");
	buttons(dialog)[0].firePress();
	assert.strictEqual(await yes, true);
	await gone(dialog);

	const no = QuickDialog.confirm({ message: "Leave?" });
	dialog = await openDialog();
	buttons(dialog)[1].firePress();
	assert.strictEqual(await no, false);
	await gone(dialog);
});

QUnit.test("error and information come with their state, icon and action", async (assert) => {
	const error = QuickDialog.error({ message: "Failed" });
	let dialog = await openDialog();

	assert.strictEqual(dialog.getState(), ValueState.Error);
	assert.strictEqual(dialog.getIcon(), "sap-icon://error");
	assert.deepEqual(buttons(dialog).map((button) => button.getText()), ["Close"]);
	buttons(dialog)[0].firePress();
	assert.strictEqual(await error, MessageAction.Close);
	await gone(dialog);

	const information = QuickDialog.information({ message: "Done", state: ValueState.Success });
	dialog = await openDialog();

	assert.strictEqual(dialog.getState(), ValueState.Success, "a state that was given wins");
	buttons(dialog)[0].firePress();
	assert.strictEqual(await information, MessageAction.Ok);
	await gone(dialog);
});

QUnit.test("input returns the text of its field", async (assert) => {
	const result = QuickDialog.input({
		label: "Name",
		value: "report.pdf",
		actions: ["Rename", MessageAction.Cancel],
	});
	const dialog = await openDialog();
	const [label, input] = content(dialog).getItems() as [Label, Input];

	assert.strictEqual(label.getText(), "Name");
	assert.strictEqual(
		input.getFocusDomRef()?.getAttribute("aria-labelledby"),
		label.getId(),
		"it names the field",
	);
	assert.strictEqual(input.getValue(), "report.pdf");

	input.setValue("summary.pdf");
	buttons(dialog)[0].firePress();

	assert.deepEqual(await result, { action: "Rename", value: "summary.pdf" });
	await gone(dialog);
});

QUnit.test("Enter in the field chooses the emphasized action, or the first one", async (assert) => {
	const emphasized = QuickDialog.input({
		actions: [MessageAction.Cancel, "Rename"],
		emphasizedAction: "Rename",
	});
	let dialog = await openDialog();
	let input = content(dialog).getItems()[0] as Input;

	keydown(input.getDomRef("inner") as HTMLElement, "Enter");
	assert.strictEqual((await emphasized).action, "Rename");
	await gone(dialog);

	const first = QuickDialog.input({ actions: ["Save", MessageAction.Cancel] });
	dialog = await openDialog();
	input = content(dialog).getItems()[0] as Input;

	keydown(input.getDomRef("inner") as HTMLElement, "Enter");
	assert.strictEqual((await first).action, "Save");
	await gone(dialog);
});

/** the field, the pad and what is under the field of a number dialog */
function numberDialog(dialog: Dialog) {
	const items = content(dialog).getItems();
	const input = items[items.length - 2] as Input;
	const pad = items[items.length - 1] as NumberPad;
	const native = () => input.getDomRef("inner") as HTMLInputElement;

	return {
		input: input,
		pad: pad,
		native: native,
		push: (key: string) => {
			(pad.getAggregation("_buttons") as Button[])
				.find((button) => button.getText() === key)
				?.firePress();
		},
		enter: () => {
			pad.fireEnter({ value: native().value });
		},
		problem: () => {
			sap.ui.getCore().applyChanges();
			return input.getDomRef("stateText")?.textContent ?? "";
		},
	};
}

QUnit.test("number has a pad that types over the number that is there", async (assert) => {
	const result = QuickDialog.number({ label: "Quantity", value: 12 });
	const dialog = await openDialog();
	const { input, native, push } = numberDialog(dialog);

	assert.deepEqual(
		buttons(dialog).map((button) => [button.getText(), button.getType()]),
		[
			["Ok", ButtonType.Emphasized],
			["Cancel", ButtonType.Default],
		],
	);
	await waitFor(() => document.activeElement === native(), "the field has no focus");
	await waitFor(() => native().selectionEnd === 2, "the number is not selected");
	assert.strictEqual(native().getAttribute("inputmode"), "none", "no second keyboard");

	push("3");
	push("4");
	assert.strictEqual(input.getValue(), "34");

	buttons(dialog)[0].firePress();
	assert.deepEqual(await result, { action: MessageAction.Ok, value: 34 });
	await gone(dialog);
});

QUnit.test("number does not let go of a number that is not allowed", async (assert) => {
	const result = QuickDialog.number({ min: 1, max: 10 });
	const dialog = await openDialog();
	const { input, pad, native, push, enter, problem } = numberDialog(dialog);

	assert.notOk(pad.getShowSign(), "there is nothing below zero");
	assert.notOk(pad.getShowDecimalSeparator(), "and nothing in between");

	enter();
	assert.strictEqual(problem(), "Enter a number");
	assert.strictEqual(native().getAttribute("aria-invalid"), "true");

	push("1");
	assert.strictEqual(problem(), "", "typing takes the error away");
	push("1");
	enter();
	assert.strictEqual(problem(), "Enter a number from 1 to 10");

	input.setValue("2.0");
	buttons(dialog)[0].firePress();
	assert.strictEqual(problem(), "Enter a whole number");
	assert.ok(dialog.isOpen());

	input.setValue("7");
	enter();
	assert.deepEqual(await result, { action: MessageAction.Ok, value: 7 });
	await gone(dialog);
});

QUnit.test("number goes below zero and in between where it is told to", async (assert) => {
	setLanguage("de");

	const result = QuickDialog.number({ min: -20.5, decimals: 1 });
	const dialog = await openDialog();
	const { pad, native, push, enter, problem } = numberDialog(dialog);

	assert.ok(pad.getShowSign());
	for (const key of ["-", "2", "1", ",", "2", "5"]) {
		push(key);
	}
	assert.strictEqual(native().value, "-21,25");
	enter();
	assert.strictEqual(problem(), "Höchstens 1 Nachkommastellen");

	native().setSelectionRange(5, 6);
	pad.insertText("");
	enter();
	assert.strictEqual(problem(), "Mindestens -20,5 eingeben");

	native().setSelectionRange(2, 3);
	push("0");
	keydown(native(), "Enter");
	assert.deepEqual(await result, { action: MessageAction.Ok, value: -20.2 });
	await gone(dialog);
});

QUnit.test("number can always be cancelled", async (assert) => {
	const empty = QuickDialog.number({});
	let dialog = await openDialog();

	buttons(dialog)[1].firePress();
	assert.deepEqual(await empty, { action: MessageAction.Cancel, value: null });
	await gone(dialog);

	const tooHigh = QuickDialog.number({ value: 11, max: 10 });
	dialog = await openDialog();

	buttons(dialog)[1].firePress();
	assert.deepEqual(await tooHigh, { action: MessageAction.Cancel, value: null });
	await gone(dialog);
});

QUnit.test("a dialog has the size of the application, unless it is given one", async (assert) => {
	DefaultSize.set(SizeMode.XL);
	try {
		const result = QuickDialog.number({ label: "Quantity", buttonSize: SizeMode.S });
		const dialog = await openDialog();
		const [label, input, pad] = content(dialog).getItems() as [Label, Input, NumberPad];

		assert.deepEqual(
			[label, input, pad, buttons(dialog)[0]].map((control) => control.getSize()),
			[SizeMode.XL, SizeMode.XL, SizeMode.XL, SizeMode.S],
		);
		buttons(dialog)[1].firePress();
		await result;
		await gone(dialog);
	} finally {
		DefaultSize.set(null);
	}
});

QUnit.test("select returns the key that is picked and shows the second values", async (assert) => {
	const result = QuickDialog.select({
		selectedKey: "b",
		items: [
			{ key: "a", text: "Apple", additionalText: "red" },
			{ key: "b", text: "Banana", additionalText: "yellow" },
		],
	});
	const dialog = await openDialog();
	const comboBox = content(dialog).getItems()[0] as ComboBox;

	assert.strictEqual(comboBox.getValue(), "Banana");
	assert.ok(comboBox.getShowSecondaryValues());

	comboBox.setSelectedKey("a");
	buttons(dialog)[0].firePress();

	assert.deepEqual(await result, { selectedKey: "a", action: MessageAction.Ok });
	await gone(dialog);
});

QUnit.test("details says its message once, and keeps the rest behind a link", async (assert) => {
	const result = QuickDialog.details({
		title: "The backend did not answer.",
		details: "Error code: 500",
		state: ValueState.Error,
	});
	const dialog = await openDialog();
	const [message, link, details] = content(dialog).getItems() as [Text, Link, Text];

	assert.notOk(dialog.getTitle(), "the header does not repeat the message");
	assert.strictEqual(message.getText(), "The backend did not answer.");
	assert.strictEqual(link.getText(), "Show details");
	assert.notOk(details.getVisible(), "the details are folded away");

	link.firePress();

	assert.ok(details.getVisible());
	assert.notOk(link.getVisible());

	buttons(dialog)[0].firePress();
	assert.strictEqual(await result, MessageAction.Ok);
	await gone(dialog);
});

QUnit.test("the dialog ends with its buttons, with no empty strip below them", async (assert) => {
	const result = QuickDialog.show({
		title: "Publish",
		message: "Publish the draft?",
		actions: ["Publish", "Save Draft", MessageAction.Cancel],
		buttonSize: SizeMode.XL,
	});
	const dialog = await openDialog();
	const dom = dialog.getDomRef() as HTMLElement;

	await waitFor(
		() =>
			(
				dialog as unknown as { oPopup: { getOpenState(): string } }
			).oPopup.getOpenState() === "OPEN",
		"the dialog never finished opening",
	);

	const bottom = dom.getBoundingClientRect().bottom;
	// UI5 before 1.110 has no footer: the buttons end the content there, and
	// the padding of the content below them is the dialog's own
	const bar = dom.querySelector(".sapMDialogFooter");

	if (bar) {
		assert.ok(
			Math.abs(bottom - bar.getBoundingClientRect().bottom) < 1,
			"the footer is the bottom of the dialog",
		);
	}
	// a button that does not fit into a narrow dialog waits in the overflow
	buttons(dialog)
		.filter((button) => button.getDomRef())
		.forEach((button) => {
			assert.ok(
				(button.getDomRef() as HTMLElement).getBoundingClientRect().bottom <= bottom,
				`${button.getText()} is not cut off`,
			);
		});

	buttons(dialog)[2].firePress();
	assert.strictEqual(await result, MessageAction.Cancel);
	await gone(dialog);
});
