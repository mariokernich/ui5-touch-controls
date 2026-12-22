import Log from "sap/base/Log";
import SapMButton from "sap/m/Button";
import SapMCheckBox from "sap/m/CheckBox";
import SapMComboBox from "sap/m/ComboBox";
import SapMDatePicker from "sap/m/DatePicker";
import SapMInput from "sap/m/Input";
import Label from "sap/m/Label";
import SapMLink from "sap/m/Link";
import SapMRadioButton from "sap/m/RadioButton";
import SapMRadioButtonGroup from "sap/m/RadioButtonGroup";
import SapMSegmentedButton from "sap/m/SegmentedButton";
import SapMSelect from "sap/m/Select";
import SapMStepInput from "sap/m/StepInput";
import SapMSwitch from "sap/m/Switch";
import SapMText from "sap/m/Text";
import SapMTextArea from "sap/m/TextArea";
import SapMTimePicker from "sap/m/TimePicker";
import type Control from "sap/ui/core/Control";
import Item from "sap/ui/core/Item";
import ColumnLayout from "sap/ui/layout/form/ColumnLayout";
import Form from "sap/ui/layout/form/Form";
import FormContainer from "sap/ui/layout/form/FormContainer";
import FormElement from "sap/ui/layout/form/FormElement";
import type FormLayout from "sap/ui/layout/form/FormLayout";
import ResponsiveGridLayout from "sap/ui/layout/form/ResponsiveGridLayout";
import SimpleForm from "sap/ui/layout/form/SimpleForm";
import BarcodeInput from "ui5/touch/controls/BarcodeInput";
import Button from "ui5/touch/controls/Button";
import CheckBox from "ui5/touch/controls/CheckBox";
import ComboBox from "ui5/touch/controls/ComboBox";
import DatePicker from "ui5/touch/controls/DatePicker";
import Input from "ui5/touch/controls/Input";
import Link from "ui5/touch/controls/Link";
import RadioButton from "ui5/touch/controls/RadioButton";
import RadioButtonGroup from "ui5/touch/controls/RadioButtonGroup";
import SegmentedButton from "ui5/touch/controls/SegmentedButton";
import SegmentedButtonItem from "ui5/touch/controls/SegmentedButtonItem";
import Select from "ui5/touch/controls/Select";
import SignaturePad from "ui5/touch/controls/SignaturePad";
import StepInput from "ui5/touch/controls/StepInput";
import Switch from "ui5/touch/controls/Switch";
import Text from "ui5/touch/controls/Text";
import TextArea from "ui5/touch/controls/TextArea";
import TimePicker from "ui5/touch/controls/TimePicker";
import { cleanUp, place, render, tap } from "./helpers";

/** a control that can tell a form to leave its width alone */
type FormContent = Control & { getFormDoNotAdjustWidth?(): boolean };

interface Field {
	/** makes the control */
	create: () => Control;
	/** whether it is as wide as the cell of the form it is in */
	fillsCell: boolean;
	/** makes the sap.m original, for a control that has one */
	original?: () => Control;
}

/**
 * Every control of the library that belongs into a form, by its name. The
 * keyboards and the toolbars do not - neither does a sap.m.Toolbar.
 */
const FIELDS: Record<string, Field> = {
	BarcodeInput: { create: () => new BarcodeInput(), fillsCell: true },
	Button: {
		create: () => new Button({ text: "Go" }),
		original: () => new SapMButton({ text: "Go" }),
		fillsCell: true,
	},
	CheckBox: {
		create: () => new CheckBox(),
		original: () => new SapMCheckBox(),
		fillsCell: false,
	},
	"CheckBox with a text": {
		create: () => new CheckBox({ text: "Active" }),
		original: () => new SapMCheckBox({ text: "Active" }),
		fillsCell: true,
	},
	ComboBox: {
		create: () => new ComboBox(),
		original: () => new SapMComboBox(),
		fillsCell: true,
	},
	DatePicker: {
		create: () => new DatePicker(),
		original: () => new SapMDatePicker(),
		fillsCell: true,
	},
	Input: {
		create: () => new Input(),
		original: () => new SapMInput(),
		fillsCell: true,
	},
	Link: {
		create: () => new Link({ text: "More" }),
		original: () => new SapMLink({ text: "More" }),
		fillsCell: false,
	},
	RadioButton: {
		create: () => new RadioButton(),
		original: () => new SapMRadioButton(),
		fillsCell: false,
	},
	"RadioButton with a text": {
		create: () => new RadioButton({ text: "Air" }),
		original: () => new SapMRadioButton({ text: "Air" }),
		fillsCell: true,
	},
	RadioButtonGroup: {
		create: () =>
			new RadioButtonGroup({
				buttons: [new RadioButton({ text: "Air" }), new RadioButton({ text: "Sea" })],
			}),
		original: () => new SapMRadioButtonGroup(),
		fillsCell: true,
	},
	SegmentedButton: {
		create: () =>
			new SegmentedButton({
				items: [
					new SegmentedButtonItem({ key: "a", text: "A" }),
					new SegmentedButtonItem({ key: "b", text: "B" }),
				],
			}),
		original: () => new SapMSegmentedButton(),
		fillsCell: false,
	},
	Select: {
		create: () => new Select({ items: [new Item({ key: "a", text: "A" })] }),
		original: () => new SapMSelect(),
		fillsCell: true,
	},
	SignaturePad: { create: () => new SignaturePad(), fillsCell: true },
	// these three have no width of their own to be adjusted; the text is a
	// block and takes the line it is in
	StepInput: {
		create: () => new StepInput(),
		original: () => new SapMStepInput(),
		fillsCell: false,
	},
	Switch: {
		create: () => new Switch(),
		original: () => new SapMSwitch(),
		fillsCell: false,
	},
	Text: {
		create: () => new Text({ text: "Ready" }),
		original: () => new SapMText({ text: "Ready" }),
		fillsCell: true,
	},
	TextArea: {
		create: () => new TextArea(),
		original: () => new SapMTextArea(),
		fillsCell: true,
	},
	TimePicker: {
		create: () => new TimePicker(),
		original: () => new SapMTimePicker(),
		fillsCell: true,
	},
};

/** An editable form with one labelled line per control. */
function formOf(layout: FormLayout, ...fields: Control[]): Form {
	return new Form({
		editable: true,
		width: "600px",
		layout: layout,
		formContainers: [
			new FormContainer({
				formElements: fields.map(
					(field) => new FormElement({ label: "Label", fields: [field] }),
				),
			}),
		],
	});
}

/**
 * What a form had to say about its content while the callback ran. It only
 * logs a warning, and those are not recorded by default.
 */
function formWarnings(callback: () => void): string[] {
	const level = Log.getLevel();
	const messages: string[] = [];
	// the typings ask for a marker that exists in the typings only
	const listener = {
		onLogEntry: (entry: { message: string }) => {
			if (entry.message.includes("valid Form content")) {
				messages.push(entry.message);
			}
		},
	} as unknown as Parameters<typeof Log.addLogListener>[0];

	Log.setLevel(Log.Level.WARNING);
	Log.addLogListener(listener);
	try {
		callback();
	} finally {
		Log.removeLogListener(listener);
		Log.setLevel(level);
	}

	return messages;
}

/** the width of the control and of the cell of the form around it */
function widths(control: Control): { control: number; cell: number } {
	const dom = control.getDomRef() as HTMLElement;
	const cell = dom.parentElement as HTMLElement;
	const style = window.getComputedStyle(cell);

	return {
		control: dom.getBoundingClientRect().width,
		cell:
			cell.getBoundingClientRect().width -
			parseFloat(style.paddingLeft) -
			parseFloat(style.paddingRight),
	};
}

QUnit.module("in a form", {
	afterEach: cleanUp,
});

for (const [name, { create, original, fillsCell }] of Object.entries(FIELDS)) {
	QUnit.test(`${name} is content of a ColumnLayout`, (assert) => {
		const control = create();

		// a ColumnLayout throws for anything that is no form content
		place(formOf(new ColumnLayout(), control));

		assert.ok(control.getDomRef(), "it is rendered");

		const width = widths(control);

		if (fillsCell) {
			assert.ok(
				Math.abs(width.control - width.cell) < 1,
				`as wide as its cell: ${width.control} of ${width.cell}`,
			);
		} else {
			assert.ok(
				width.control < width.cell - 1,
				`keeps its own width: ${width.control} of ${width.cell}`,
			);
		}
	});

	QUnit.test(`${name} is content of the other layouts, without a warning`, (assert) => {
		const responsive = create();
		const simple = create();

		assert.deepEqual(
			formWarnings(() => {
				place(formOf(new ResponsiveGridLayout(), responsive));
				place(
					new SimpleForm({
						editable: true,
						layout: "ColumnLayout",
						content: [new Label({ text: "Label" }), simple],
					}),
				);
			}),
			[],
		);
		assert.ok(responsive.getDomRef(), "rendered by a ResponsiveGridLayout");
		assert.ok(simple.getDomRef(), "rendered by a SimpleForm");
	});

	if (original) {
		QUnit.test(`${name} tells a form about its width what sap.m tells it`, (assert) => {
			const control = create() as FormContent;
			const sapM = original() as FormContent;

			assert.ok(sapM.isA("sap.ui.core.IFormContent"), "the original is form content");
			assert.strictEqual(
				Boolean(control.getFormDoNotAdjustWidth?.()),
				Boolean(sapM.getFormDoNotAdjustWidth?.()),
			);

			control.destroy();
			sapM.destroy();
		});
	}
}

QUnit.test("a width that is set stays in a form", (assert) => {
	const input = new Input({ width: "120px" });

	place(formOf(new ColumnLayout(), input));

	assert.strictEqual(widths(input).control, 120);
});

QUnit.test("a field keeps the width of its cell when it is rendered again", (assert) => {
	const input = new Input();

	place(formOf(new ColumnLayout(), input));
	input.setValue("4711");
	input.invalidate();
	render();

	const width = widths(input);

	assert.ok(Math.abs(width.control - width.cell) < 1);
});

/** the element the label of a line of a form renders for a control */
function labelOf(control: Control): HTMLLabelElement {
	const label = (control.getParent() as FormElement).getLabelControl() as Label;

	return label.getDomRef() as HTMLLabelElement;
}

QUnit.test("the label of a StepInput points at the field between its buttons", (assert) => {
	const stepInput = new StepInput();

	place(formOf(new ColumnLayout(), stepInput));

	const field = stepInput.getDomRef()?.querySelector("input");

	assert.ok(field);
	assert.strictEqual(labelOf(stepInput).control, field);
});

QUnit.test("a tap on the label of a Select puts the focus on it", (assert) => {
	const select = new Select({ items: [new Item({ key: "a", text: "A" })] });

	place(formOf(new ColumnLayout(), select));

	const label = labelOf(select);

	assert.ok(label.control, "the label has something to point at");

	tap(label);

	assert.strictEqual(document.activeElement, select.getDomRef());
	assert.strictEqual(
		select.getDomRef()?.getAttribute("aria-expanded"),
		"false",
		"the list stays closed",
	);
});

QUnit.test("a Select is named by its label", (assert) => {
	const select = new Select({ items: [new Item({ key: "a", text: "A" })] });

	place(formOf(new ColumnLayout(), select));

	assert.strictEqual(
		select.getDomRef()?.getAttribute("aria-labelledby"),
		labelOf(select).id,
	);
});

QUnit.test("a Select without a label names none", (assert) => {
	const select = place(new Select());

	assert.notOk(select.getDomRef()?.hasAttribute("aria-labelledby"));
});

QUnit.test("the label of a disabled Select does not focus it", (assert) => {
	const select = new Select({ enabled: false });

	place(formOf(new ColumnLayout(), select));
	tap(labelOf(select));

	assert.notStrictEqual(document.activeElement, select.getDomRef());
});
