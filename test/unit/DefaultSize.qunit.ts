import VBox from "sap/m/VBox";
import type Control from "sap/ui/core/Control";
import CustomData from "sap/ui/core/CustomData";
import Button from "ui5/touch/controls/Button";
import DefaultSize from "ui5/touch/controls/DefaultSize";
import Input from "ui5/touch/controls/Input";
import NumberPad from "ui5/touch/controls/NumberPad";
import StepInput from "ui5/touch/controls/StepInput";
import { SizeMode } from "ui5/touch/controls/library";
import { cleanUp, place, render } from "./helpers";

/** the size a control is drawn in */
function shownSize(control: Control): string | undefined {
	return [...(control.getDomRef()?.classList ?? [])]
		.find((name) => name.startsWith("sizedSize"))
		?.slice("sizedSize".length);
}

QUnit.module("DefaultSize", {
	afterEach: () => {
		DefaultSize.set(null);
		cleanUp();
	},
});

QUnit.test("without one every control keeps the size it always had", (assert) => {
	assert.strictEqual(DefaultSize.get(), null);
	assert.strictEqual(shownSize(place(new Button())), "M");
});

QUnit.test("the size of the application reaches what is on the screen", (assert) => {
	const plain = place(new Button());
	const own = place(new Button({ size: SizeMode.S }));
	const medium = place(new Button({ size: SizeMode.M }));

	DefaultSize.set(SizeMode.XL);
	render();

	assert.strictEqual(plain.getSize(), SizeMode.XL);
	assert.strictEqual(shownSize(plain), "XL");
	assert.strictEqual(shownSize(own), "S", "a size of its own wins");
	assert.strictEqual(shownSize(medium), "M", "even if it is the usual one");

	DefaultSize.set(null);
	render();
	assert.strictEqual(shownSize(plain), "M", "and it can be taken back");
});

QUnit.test("the nearest container counts", (assert) => {
	const inner = new Button();
	const outer = new Button();
	const outside = place(new Button());
	const innerBox = new VBox({ items: [inner] });
	const outerBox = place(new VBox({ items: [innerBox, outer] }));

	DefaultSize.set(SizeMode.S);
	DefaultSize.set(SizeMode.L, outerBox);
	DefaultSize.set(SizeMode["3XL"], innerBox);
	render();

	assert.deepEqual([inner, outer, outside].map(shownSize), ["3XL", "L", "S"]);
	assert.strictEqual(DefaultSize.get(innerBox), SizeMode["3XL"]);
	assert.strictEqual(DefaultSize.get(outside), SizeMode.S);

	DefaultSize.set(null, innerBox);
	render();
	assert.deepEqual([inner, outer, outside].map(shownSize), ["L", "L", "S"]);
});

QUnit.test("a view says it with custom data", (assert) => {
	const button = new Button();

	place(
		new VBox({
			customData: [new CustomData({ key: "touchSize", value: "2XL" })],
			items: [button],
		}),
	);
	assert.strictEqual(shownSize(button), "2XL");
});

QUnit.test("custom data that is no size is not taken for one", (assert) => {
	const button = new Button();

	place(
		new VBox({
			customData: [new CustomData({ key: "touchSize", value: "huge" })],
			items: [button],
		}),
	);
	assert.strictEqual(shownSize(button), "M");
});

QUnit.test("what a control is made of follows it", (assert) => {
	const stepInput = new StepInput({ keyboard: new NumberPad() });
	const input = new Input({ keyboard: new NumberPad({ size: SizeMode.S }) });

	place(
		new VBox({
			customData: [new CustomData({ key: "touchSize", value: "L" })],
			items: [stepInput, input],
		}),
	);

	assert.strictEqual(shownSize(stepInput.getAggregation("_plusButton") as Button), "L");
	assert.strictEqual(shownSize(stepInput.getAggregation("_input") as Input), "L");
	assert.strictEqual((stepInput.getKeyboard() as NumberPad).getSize(), SizeMode.L);
	assert.strictEqual((input.getKeyboard() as NumberPad).getSize(), SizeMode.S);
});
