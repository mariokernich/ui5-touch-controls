import SapMLabel from "sap/m/Label";
import Input from "ui5/touch/controls/Input";
import Label from "ui5/touch/controls/Label";
import { SizeMode } from "ui5/touch/controls/library";
import { cleanUp, place, render } from "./helpers";

function fontSize(control: { getDomRef(): Element | null }): number {
	return parseFloat(getComputedStyle(control.getDomRef() as Element).fontSize);
}

QUnit.module("Label", {
	afterEach: cleanUp,
});

QUnit.test("draws what sap.m.Label draws", (assert) => {
	const settings = { text: "Name", required: true, showColon: true, wrapping: true };
	const label = place(new Label(settings));
	const original = place(new SapMLabel(settings));
	const own = ["sizedLabel", "sizedSizeM"];
	const classes = (control: { getDomRef(): Element | null }) =>
		[...(control.getDomRef()?.classList ?? [])].filter((name) => !own.includes(name)).sort();

	assert.deepEqual(classes(label), classes(original));
	assert.strictEqual(
		label.getDomRef()?.innerHTML.split(label.getId()).join("id"),
		original.getDomRef()?.innerHTML.split(original.getId()).join("id"),
	);
});

QUnit.test("grows with its size, the asterisk too", (assert) => {
	const label = place(new Label({ text: "Name", required: true, size: SizeMode.S }));
	const asterisk = () =>
		parseFloat(
			getComputedStyle(
				label.getDomRef()?.querySelector(".sapMLabelColonAndRequired") as Element,
				"::after",
			).fontSize,
		);
	const sizes = [];

	for (const size of Object.values(SizeMode)) {
		label.setSize(size);
		render();
		sizes.push(fontSize(label));
		assert.strictEqual(asterisk(), fontSize(label), `the asterisk in ${size}`);
		assert.deepEqual(
			[...(label.getDomRef()?.classList ?? [])].filter((name) => name.startsWith("sizedSize")),
			[`sizedSize${size}`],
			"one size at a time",
		);
	}

	assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b), sizes.join(", "));
	assert.ok(sizes[sizes.length - 1] > sizes[0]);
});

QUnit.test("names a field and marks it as required", (assert) => {
	const input = new Input();

	const label = place(new Label({ text: "Name", required: true, labelFor: input }));
	place(input);

	assert.strictEqual(
		input.getFocusDomRef()?.getAttribute("aria-labelledby"),
		label.getId(),
	);
	assert.strictEqual(
		label.getDomRef()?.getAttribute("for") ??
			label.getDomRef()?.querySelector("label")?.getAttribute("for"),
		input.getIdForLabel(),
		"a tap on it goes into the field",
	);
});
