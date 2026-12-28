import type Popover from "sap/m/Popover";
import Control from "sap/ui/core/Control";
import type { MetadataOptions } from "sap/ui/core/Element";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import type RenderManager from "sap/ui/core/RenderManager";
import Device from "sap/ui/Device";
import { ValueState } from "sap/ui/core/library";
import FieldKeyboard from "./FieldKeyboard";
import { setCaret } from "./caret";
import { closeField, openField, renderValueState } from "./field";
import { renderLabels } from "./labels";
import { ISized, SizeMode } from "./library";
import { getEffectiveSize } from "./size";

/** the keys that would move the caret, which nobody sees in here */
const CARET_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"];

/** what stands in the native input for a digit, see needsDots */
const DOT = "\u2022";

/**
 * A field for a short number that is entered digit by digit - the PIN somebody
 * signs in with at a terminal many people work at, or the code that was sent
 * to a phone.
 *
 * There is no <code>sap.m</code> equivalent. Every digit has a box of its own,
 * so it can be seen from a distance how many are still to come, and
 * {@link #event:complete complete} is fired with the last one: nobody has to
 * look for a button.
 *
 * <pre>
 * &lt;tc:PinInput length="4" size="3XL" complete=".onSignIn" showKeyboard="true"&gt;
 *     &lt;tc:keyboard&gt;
 *         &lt;tc:NumberPad size="3XL" /&gt;
 *     &lt;/tc:keyboard&gt;
 * &lt;/tc:PinInput&gt;
 * </pre>
 *
 * The digits are shown as dots and are not written into the page. What the
 * PIN is worth is decided by who checks it: that belongs on a server, which
 * also has to limit how often it can be tried.
 *
 * To let somebody try again, set the <code>value</code> to an empty string and
 * the <code>valueState</code> to an error.
 *
 * @namespace ui5.touch.controls
 */
export default class PinInput extends Control implements ISized {
	// Written by init and by setValue, which the constructor of the base class
	// calls - that is, before the field declarations of this class are
	// applied. Declared, they are types and nothing else, so nothing is
	// written over what was put there.
	/** the popover with the on-screen keyboard, and what goes with it */
	private declare keyboardSupport: FieldKeyboard;
	/** the value the last change event was fired for, see commitChange */
	private declare lastChangeValue: string;

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * The digits that are entered so far.
			 */
			value: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * How many digits there are.
			 */
			length: { type: "int", group: "Behavior", defaultValue: 4 },
			/**
			 * Whether dots are shown in place of the digits. A code that is
			 * used only once can be shown as it is, which makes it easier to
			 * enter.
			 */
			masked: { type: "boolean", group: "Appearance", defaultValue: true },
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the value can be changed by the user.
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
			 * <code>valueState</code>, e.g. that the PIN was wrong.
			 */
			valueStateText: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Touch size of the boxes.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
			/**
			 * Indicates whether the keyboard in the
			 * {@link #getKeyboard keyboard} aggregation is shown in
			 * a popover below the field while the field has the focus.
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
			 * The on-screen keyboard shown while the field has the focus, if
			 * {@link #getShowKeyboard showKeyboard} is set - a
			 * {@link ui5.touch.controls.NumberPad} as a rule.
			 */
			keyboard: {
				type: "ui5.touch.controls.KeyboardBase",
				multiple: false,
				// the keyboard is rendered inside the popover, but stays
				// reachable through getKeyboard()
				forwarding: {
					getter: "getKeyboardPopover",
					aggregation: "content",
				},
			},
			/**
			 * The popover carrying the keyboard.
			 */
			_keyboardPopover: {
				type: "sap.m.Popover",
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
			 * Fired with every digit that is entered or deleted.
			 */
			liveChange: {
				parameters: {
					/**
					 * The digits that are entered so far.
					 */
					value: { type: "string" },
				},
			},
			/**
			 * Fired as soon as the last digit is entered.
			 */
			complete: {
				parameters: {
					/**
					 * All the digits.
					 */
					value: { type: "string" },
				},
			},
			/**
			 * Fired when the value has changed and the user confirms it with
			 * <kbd>Enter</kbd> or leaves the field, whether all the digits
			 * are there or not.
			 */
			change: {
				parameters: {
					/**
					 * The digits that are entered.
					 */
					value: { type: "string" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $PinInputSettings);
	constructor(id?: string, settings?: $PinInputSettings);
	constructor(id?: string, settings?: $PinInputSettings) {
		super(id, settings);
	}

	init(): void {
		this.lastChangeValue = "";
		this.keyboardSupport = new FieldKeyboard(this, {
			getInput: () => this.getInnerInput(),
			enter: () => {
				this.commitChange();
			},
		});
	}

	/**
	 * The size of the field: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	/**
	 * How much the on-screen keyboard may write.
	 *
	 * @private
	 */
	getMaxLength(): number {
		return this.getLength();
	}

	/**
	 * The forwarding target of the <code>keyboard</code> aggregation, see
	 * {@link FieldKeyboard#getPopover}.
	 */
	private getKeyboardPopover(): Popover {
		return this.keyboardSupport.getPopover();
	}

	/**
	 * The popover of the keyboard puts the focus back into the field when it
	 * closes. When it closes because the focus has just left the field, the
	 * field declines - the focus stays wherever the user put it, see
	 * {@link FieldKeyboard#closeForFocusLoss}.
	 */
	applyFocusInfo(focusInfo: { preventScroll?: boolean }): this {
		if (this.keyboardSupport.isClosingForFocusLoss()) {
			return this;
		}

		return super.applyFocusInfo(focusInfo);
	}

	private getInnerInput(): HTMLInputElement | null {
		return this.getDomRef("inner") as HTMLInputElement | null;
	}

	/**
	 * The inner input element is what the user types into, so it is also what
	 * gets the focus.
	 */
	getFocusDomRef(): Element | null {
		return this.getInnerInput() ?? super.getFocusDomRef();
	}

	/**
	 * A label points at the native input, so a tap on the label puts the focus
	 * into the field.
	 */
	getIdForLabel(): string {
		return this.getId() + "-inner";
	}

	/** the digits in a text, as many of them as there are boxes */
	private toDigits(text: string): string {
		return text.replace(/\D/g, "").slice(0, Math.max(0, this.getLength()));
	}

	/**
	 * Sets the digits without a rendering, so the focus stays in the field. A
	 * value set from the outside is not a change of the user: it fires no
	 * event.
	 */
	setValue(value: string): this {
		this.setProperty("value", value, true);
		this.lastChangeValue = this.getValue();
		this.showDigits();

		return this;
	}

	/**
	 * Whether the native input is one for a text, with dots in it, and not one
	 * for a password.
	 *
	 * Two passwords on a page - the new PIN, and the same once more - are a new
	 * password to Safari. It then offers to make one up, in place of the
	 * keyboard and whatever <code>autocomplete</code> says. With the on-screen
	 * keyboard of the field there is nothing it could take the place of.
	 */
	private needsDots(): boolean {
		return (
			this.getMasked() &&
			!this.keyboardSupport.canShow() &&
			(Device.os.ios || Device.browser.safari)
		);
	}

	/** Whether the native input has dots in it, as it was rendered. */
	private hasDots(input: HTMLInputElement): boolean {
		return this.getMasked() && input.type === "text";
	}

	/** The digits in the native input: a dot is one that was there before. */
	private readDigits(input: HTMLInputElement): string {
		if (!this.hasDots(input)) {
			return this.toDigits(input.value);
		}

		const kept = input.value.split(DOT).length - 1;

		return this.toDigits(this.toDigits(this.getValue()).slice(0, kept) + input.value);
	}

	/** Brings the native input and the boxes in line with the value. */
	private showDigits(): void {
		const input = this.getInnerInput();

		if (!input) {
			return;
		}

		const digits = this.toDigits(this.getValue());
		const text = this.hasDots(input) ? DOT.repeat(digits.length) : digits;
		const boxes = this.getDomRef("boxes")?.children ?? [];

		if (input.value !== text) {
			input.value = text;
		}
		Array.from(boxes).forEach((box, index) => {
			const isFilled = index < digits.length;

			box.classList.toggle("sizedPinInputBoxFilled", isFilled);
			// where the next digit goes; the last box once all are there
			box.classList.toggle(
				"sizedPinInputBoxNext",
				index === Math.min(digits.length, boxes.length - 1),
			);
			// a digit nobody is meant to read is not in the page either
			box.textContent = isFilled && !this.getMasked() ? digits[index] : "";
		});
	}

	onBeforeRendering(): void {
		this.keyboardSupport.update();
	}

	onAfterRendering(): void {
		this.showDigits();
	}

	/** Takes over what was typed or pasted, digits only. */
	oninput(): void {
		const input = this.getInnerInput();

		if (!input) {
			return;
		}

		const before = this.getValue();
		const digits = this.readDigits(input);

		this.setProperty("value", digits, true);
		this.showDigits();
		if (digits === before) {
			return;
		}

		this.fireLiveChange({ value: digits });
		// what the application does with that may be to empty the field
		if (digits.length === this.getLength() && this.getValue() === digits) {
			this.fireComplete({ value: digits });
		}
	}

	/**
	 * Fires <code>change</code> if the value differs from the one the last
	 * change was fired for.
	 */
	private commitChange(): void {
		const value = this.getValue();

		if (value !== this.lastChangeValue) {
			this.lastChangeValue = value;
			this.fireChange({ value: value });
		}
	}

	onsapenter(): void {
		this.commitChange();
	}

	/** Digits are entered and deleted at the end, the caret stays there. */
	onkeydown(event: KeyboardEvent): void {
		if (CARET_KEYS.includes(event.key)) {
			event.preventDefault();
		}
	}

	private moveCaretToEnd(): void {
		const input = this.getInnerInput();

		if (input) {
			setCaret(input, input.value.length);
		}
	}

	onfocusin(): void {
		this.moveCaretToEnd();
		this.keyboardSupport.handleFocusIn();
	}

	onfocusout(event: FocusEvent): void {
		if (this.keyboardSupport.handleFocusOut(event)) {
			this.commitChange();
		}
	}

	/** a tap puts the caret where the finger was, which is nowhere here */
	ontap(event: Event): void {
		if (event.target === this.getInnerInput()) {
			this.moveCaretToEnd();
			// brings back a keyboard that was closed with Escape
			this.keyboardSupport.open();
		}
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: PinInput) {
			const id = control.getId();

			openField(rm, control, "sizedPinInput");
			rm.openEnd();

			// what the user types into: it lies over the boxes and is not seen
			rm.voidStart("input", `${id}-inner`);
			rm.class("sizedPinInputInner");
			renderLabels(rm, control);
			renderValueState(rm, control);
			rm.attr(
				"type",
				control.getMasked() && !control.needsDots() ? "password" : "text",
			);
			rm.attr("inputmode", control.keyboardSupport.canShow() ? "none" : "numeric");
			// a code from a text message is offered by the device, and a PIN
			// is no password to be stored in the browser
			rm.attr("autocomplete", "one-time-code");
			if (!control.getEnabled()) {
				rm.attr("disabled", "disabled");
			} else if (!control.getEditable()) {
				rm.attr("readonly", "readonly");
			}
			rm.voidEnd();

			// what the user sees; filled by showDigits, so that no digit is
			// written into the page while rendering
			rm.openStart("div", `${id}-boxes`);
			rm.class("sizedPinInputBoxes");
			rm.attr("aria-hidden", "true");
			rm.openEnd();
			for (let index = 0; index < control.getLength(); index++) {
				rm.openStart("span", `${id}-box${index}`);
				rm.class("sizedPinInputBox");
				rm.openEnd();
				rm.close("span");
			}
			rm.close("div");

			closeField(rm, control);
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(PinInput.prototype);
