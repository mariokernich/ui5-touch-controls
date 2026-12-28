import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import type RenderManager from "sap/ui/core/RenderManager";
import UI5Element, { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import { ButtonType, InputType } from "sap/m/library";
import Button from "./Button";
import Input from "./Input";
import { hasStateText, renderStateText } from "./field";
import { attachTextChange, getText } from "./i18n";
import { getLabelIds } from "./labels";
import { ISized, SizeMode, sizeClass } from "./library";
import { getEffectiveSize } from "./size";

/**
 * A step input optimized for touch devices.
 *
 * Composite control consisting of a sized minus button (decrease), a sized
 * input and a sized plus button (increase). The <code>size</code> property
 * is applied to the buttons and the input together.
 *
 * A button that is held down goes on stepping, faster the longer it is held.
 * <code>change</code> is fired once then, when it is let go of.
 *
 * @namespace ui5.touch.controls
 */
export default class StepInput extends Control implements ISized {
	// Written by init, which UI5 calls from the constructor of the base class
	// - that is, before the field declarations of this class are applied.
	// Declared, it is a type and nothing else, so nothing is written over what
	// init put there.
	/** ends the callback that follows the language */
	private declare detachTextChange: () => void;

	/** the value a button was at when it began to repeat, null if none does */
	private valueBeforeHold: number | null = null;

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * The current quantity value.
			 */
			value: { type: "float", group: "Data", defaultValue: 0 },
			/**
			 * The minimum allowed value.
			 */
			min: { type: "float", group: "Behavior", defaultValue: 0 },
			/**
			 * The maximum allowed value.
			 */
			max: { type: "float", group: "Behavior", defaultValue: 9999 },
			/**
			 * The amount by which the value is increased or decreased.
			 */
			step: { type: "float", group: "Behavior", defaultValue: 1 },
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the value can be changed by the user. A
			 * read-only step input shows its value, and its buttons are
			 * disabled.
			 */
			editable: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Visualizes the validation state, e.g. Error, Warning, Success,
			 * Information.
			 */
			valueState: {
				type: "sap.ui.core.ValueState",
				group: "Appearance",
				defaultValue: ValueState.None,
			},
			/**
			 * The text below the field that explains the
			 * <code>valueState</code>, e.g. what is wrong with the value.
			 */
			valueStateText: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Width of the control, the buttons included. Without it the field
			 * between the buttons is as wide as a few digits need.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: null,
			},
			/**
			 * Touch size applied to the buttons and the input together.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
			/**
			 * Type applied to the minus and plus buttons.
			 */
			buttonType: {
				type: "sap.m.ButtonType",
				group: "Appearance",
				defaultValue: ButtonType.Default,
			},
			/**
			 * Indicates whether the keyboard in the
			 * {@link #getKeyboard keyboard} aggregation is shown in
			 * a popover below the control while the field between the buttons
			 * has the focus.
			 *
			 * Without a keyboard in that aggregation the property has no effect.
			 * With one, the device does not bring up its own keyboard.
			 */
			showKeyboard: {
				type: "boolean",
				group: "Behavior",
				defaultValue: false,
			},
		},
		aggregations: {
			/**
			 * The on-screen keyboard shown while the field between the buttons
			 * has the focus, if {@link #getShowKeyboard showKeyboard} is set -
			 * a {@link ui5.touch.controls.NumberPad} as a rule.
			 *
			 * The value is taken over and <code>change</code> is fired with its
			 * Enter key or when the focus leaves the field.
			 */
			keyboard: {
				type: "ui5.touch.controls.KeyboardBase",
				multiple: false,
				// it is the field that is typed into, so it has the keyboard
				forwarding: {
					getter: "getInput",
					aggregation: "keyboard",
				},
			},
			/**
			 * Internal button to decrease the value.
			 */
			_minusButton: {
				type: "ui5.touch.controls.Button",
				multiple: false,
				visibility: "hidden",
			},
			/**
			 * Internal input showing the current value.
			 */
			_input: {
				type: "ui5.touch.controls.Input",
				multiple: false,
				visibility: "hidden",
			},
			/**
			 * Internal button to increase the value.
			 */
			_plusButton: {
				type: "ui5.touch.controls.Button",
				multiple: false,
				visibility: "hidden",
			},
		},
		associations: {
			/**
			 * What names the control for a screen reader, see
			 * <code>aria-labelledby</code>. The label of a form line and one
			 * with the control in its <code>labelFor</code> do so without
			 * being listed here.
			 */
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		events: {
			/**
			 * Fired when the value has been changed by user interaction
			 * (button press or direct input).
			 */
			change: {
				parameters: {
					/**
					 * The new value of the step input.
					 */
					value: { type: "float" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $StepInputSettings);
	constructor(id?: string, settings?: $StepInputSettings);
	constructor(id?: string, settings?: $StepInputSettings) {
		super(id, settings);
	}

	init(): void {
		this.setAggregation(
			"_minusButton",
			this.createStepButton("minus", "sap-icon://less", -1),
			true,
		);

		this.setAggregation(
			"_input",
			new Input(this.getId() + "-input", {
				type: InputType.Number,
				change: (event) => {
					const parsed = parseFloat(event.getParameter("value") ?? "");
					this.changeValue(isNaN(parsed) ? this.getNumericValue() : parsed);
				},
			}),
			true,
		);

		this.setAggregation(
			"_plusButton",
			this.createStepButton("plus", "sap-icon://add", 1),
			true,
		);

		// the tooltips of the two buttons are the library's and follow the
		// language, see onBeforeRendering
		this.detachTextChange = attachTextChange(() => {
			this.invalidate();
		});
	}

	exit(): void {
		this.detachTextChange();
	}

	/**
	 * The size of the control: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	/** One of the two buttons: a tap is one step, holding it goes on. */
	private createStepButton(name: string, icon: string, direction: 1 | -1): Button {
		return new Button(`${this.getId()}-${name}`, {
			icon: icon,
			press: () => {
				this.changeValue(this.getNextValue(direction));
			},
		}).repeatOnHold({
			step: () => {
				this.valueBeforeHold ??= this.getNumericValue();
				this.applyValue(this.getNextValue(direction));
			},
			// all the steps are one change of the user
			end: () => {
				const before = this.valueBeforeHold;
				const value = this.getNumericValue();

				this.valueBeforeHold = null;
				if (value !== before) {
					this.fireChange({ value: value });
				}
			},
		});
	}

	/**
	 * A form makes its content as wide as the cell it is in, where the two
	 * buttons would end up far apart. The step input keeps the width its
	 * digits need, unless it was given one.
	 */
	getFormDoNotAdjustWidth(): boolean {
		return true;
	}

	/**
	 * A label points at the field between the two buttons, so a tap on the
	 * label puts the caret into it.
	 */
	getIdForLabel(): string {
		return this.getInput().getIdForLabel();
	}

	/**
	 * What names the step input names the field between the two buttons, and
	 * so does the text that explains the value state.
	 */
	enhanceAccessibilityState(
		element: UI5Element,
		aria: { labelledby?: string; describedby?: string },
	): void {
		if (element !== this.getInput()) {
			return;
		}

		// asked for the one or the other, see renderLabels and
		// renderDescription
		if ("describedby" in aria) {
			aria.describedby = hasStateText(this) ? `${this.getId()}-stateText` : "";
		} else {
			aria.labelledby = getLabelIds(this).join(" ");
		}
	}

	private getMinusButton(): Button {
		return this.getAggregation("_minusButton") as Button;
	}

	private getInput(): Input {
		return this.getAggregation("_input") as Input;
	}

	private getPlusButton(): Button {
		return this.getAggregation("_plusButton") as Button;
	}

	/**
	 * Returns the given property value coerced to a number. Bound values may
	 * arrive as strings at runtime (e.g. two-way binding from an input field).
	 */
	private getNumericProperty(name: string, fallback: number): number {
		const value = Number(this.getProperty(name));
		return isNaN(value) ? fallback : value;
	}

	private getNumericValue(): number {
		return this.getNumericProperty("value", 0);
	}

	private getNumericMin(): number {
		return this.getNumericProperty("min", 0);
	}

	private getNumericMax(): number {
		return this.getNumericProperty("max", 9999);
	}

	private getNumericStep(): number {
		return this.getNumericProperty("step", 1);
	}

	/** the value one step further in the given direction */
	private getNextValue(direction: 1 | -1): number {
		return this.getNumericValue() + direction * this.getNumericStep();
	}

	/**
	 * Rounds the given value to the decimal precision of the step to avoid
	 * floating point artifacts (e.g. 0.1 + 0.2 = 0.30000000000000004).
	 */
	private roundToStepPrecision(value: number): number {
		const step = `${this.getNumericStep()}`;
		const decimalIndex = step.indexOf(".");
		const decimals = decimalIndex >= 0 ? step.length - decimalIndex - 1 : 0;
		return parseFloat(value.toFixed(decimals));
	}

	/**
	 * Takes over a value of the user, kept between min and max.
	 *
	 * @returns whether that changed the value
	 */
	private applyValue(newValue: number): boolean {
		const clamped = this.roundToStepPrecision(
			Math.min(this.getNumericMax(), Math.max(this.getNumericMin(), newValue)),
		);

		if (clamped === this.getNumericValue()) {
			// what was typed was out of range or no number at all, and the
			// value stays as it was - so does the field
			this.getInput().setValue(`${clamped}`);
			return false;
		}

		this.setProperty("value", clamped);

		return true;
	}

	/** Takes over a value of the user and reports it. */
	private changeValue(newValue: number): void {
		if (this.applyValue(newValue)) {
			this.fireChange({ value: this.getNumericValue() });
		}
	}

	onBeforeRendering(): void {
		const size = this.getSize();
		const enabled = this.getEnabled();
		const editable = this.getEditable();
		const value = this.getNumericValue();
		const buttonType = this.getButtonType();

		const minusButton = this.getMinusButton();
		minusButton.setTooltip(getText("STEPINPUT_DECREASE"));
		minusButton.setSize(size);
		minusButton.setType(buttonType);
		minusButton.setEnabled(enabled && editable && value > this.getNumericMin());

		const input = this.getInput();
		input.setSize(size);
		input.setEnabled(enabled);
		input.setEditable(editable);
		input.setValueState(this.getValueState());
		input.setShowKeyboard(this.getShowKeyboard());
		input.setValue(`${value}`);
		// the pad of digits on a phone or a tablet has no minus key on some
		// devices, so a value below zero keeps the full keyboard
		input.setProperty(
			"_inputMode",
			this.getNumericMin() < 0
				? ""
				: Number.isInteger(this.getNumericStep())
					? "numeric"
					: "decimal",
		);

		const plusButton = this.getPlusButton();
		plusButton.setTooltip(getText("STEPINPUT_INCREASE"));
		plusButton.setSize(size);
		plusButton.setType(buttonType);
		plusButton.setEnabled(enabled && editable && value < this.getNumericMax());
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: StepInput) {
			rm.openStart("div", control);
			rm.class("touchStepInput");
			rm.class(sizeClass(control.getSize()));
			if (control.getWidth()) {
				rm.style("width", control.getWidth());
			}
			rm.openEnd();

			rm.openStart("div", `${control.getId()}-row`);
			rm.class("touchStepInputRow");
			rm.openEnd();
			rm.renderControl(control.getMinusButton());
			rm.renderControl(control.getInput());
			rm.renderControl(control.getPlusButton());
			rm.close("div");

			renderStateText(rm, control);

			rm.close("div");
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(StepInput.prototype);
