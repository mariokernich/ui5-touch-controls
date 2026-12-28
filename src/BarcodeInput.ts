import type Popover from "sap/m/Popover";
import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import FieldKeyboard from "./FieldKeyboard";
import ScanDetector, { cutFrame, ScanKey } from "./ScanDetector";
import { closeField, openField, renderValueState } from "./field";
import { renderLabels } from "./labels";
import { ISized, SizeMode } from "./library";
import { getEffectiveSize } from "./size";

/**
 * An input field that tells a barcode scanner from a person typing.
 *
 * There is no <code>sap.m</code> equivalent. On a shop floor or in a warehouse
 * most input does not come from a keyboard but from a scanner in keyboard
 * wedge mode: it types the code into the focused field within a few
 * milliseconds and finishes with <kbd>Enter</kbd>. A plain input cannot tell
 * that apart from a person, so an application ends up either reacting to every
 * <kbd>Enter</kbd> or to none.
 *
 * This control measures the time between the keystrokes. A run of at least
 * <code>minLength</code> characters whose gaps all stay below
 * <code>scanTimeout</code>, closed by <kbd>Enter</kbd>, is a scan and fires
 * {@link #event:scan scan}; everything else is treated as manual input and
 * fires {@link #event:change change}. <code>prefix</code> and
 * <code>suffix</code> take care of scanners that frame the code with extra
 * characters.
 *
 * A scan only arrives here while the field has the focus. To take scans
 * whatever is focused, use {@link ui5.touch.controls.ScanListener}.
 *
 * @namespace ui5.touch.controls
 */
export default class BarcodeInput extends Control implements ISized {
	/** tells a scan from what a person types */
	private readonly detector = new ScanDetector();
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
			 * The value of the field.
			 */
			value: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Placeholder text shown while the field is empty.
			 */
			placeholder: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Longest gap between two keystrokes, in milliseconds, that still
			 * counts as scanner input. A person does not get anywhere near it,
			 * a scanner stays far below.
			 */
			scanTimeout: { type: "int", group: "Behavior", defaultValue: 40 },
			/**
			 * Shortest code that is accepted as a scan. Shorter bursts are
			 * treated as manual input.
			 */
			minLength: { type: "int", group: "Behavior", defaultValue: 3 },
			/**
			 * Characters the scanner sends before the code. They are cut off
			 * the scanned value.
			 */
			prefix: { type: "string", group: "Behavior", defaultValue: "" },
			/**
			 * Characters the scanner sends after the code, apart from the
			 * closing Enter. They are cut off the scanned value.
			 */
			suffix: { type: "string", group: "Behavior", defaultValue: "" },
			/**
			 * Empties the field after a scan, so the next code can be scanned
			 * right away.
			 */
			clearOnScan: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the value can be changed.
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
			 * Width of the field.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: null,
			},
			/**
			 * Touch size of the field.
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
			/**
			 * Whether the device brings up its own on-screen keyboard while the
			 * field has the focus. Where codes are only ever scanned, that
			 * keyboard takes half of the screen for nothing. Keys, the ones of
			 * the scanner included, are taken either way.
			 */
			showDeviceKeyboard: {
				type: "boolean",
				group: "Behavior",
				defaultValue: true,
			},
		},
		aggregations: {
			/**
			 * The on-screen keyboard shown while the field has the focus, if
			 * {@link #getShowKeyboard showKeyboard} is set.
			 *
			 * The keyboard types into this field, where the caret is or in place
			 * of what is selected. Its Enter key hands the code over like the
			 * one of a real keyboard, with a <code>change</code>.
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
			 * Fired when a barcode was scanned.
			 */
			scan: {
				parameters: {
					/**
					 * The scanned code, without prefix and suffix.
					 */
					value: { type: "string" },
					/**
					 * The raw input as it arrived, prefix and suffix included.
					 */
					rawValue: { type: "string" },
				},
			},
			/**
			 * Fired when the value was changed by hand - on <kbd>Enter</kbd> or
			 * when the field loses the focus.
			 */
			change: {
				parameters: {
					/**
					 * The current value of the field.
					 */
					value: { type: "string" },
				},
			},
			/**
			 * Fired on every keystroke.
			 */
			liveChange: {
				parameters: {
					/**
					 * The current value of the field.
					 */
					value: { type: "string" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $BarcodeInputSettings);
	constructor(id?: string, settings?: $BarcodeInputSettings);
	constructor(id?: string, settings?: $BarcodeInputSettings) {
		super(id, settings);
	}

	init(): void {
		this.lastChangeValue = "";
		this.keyboardSupport = new FieldKeyboard(this, {
			getInput: () => this.getInnerInput(),
			enter: () => {
				this.handOver();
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

	/**
	 * Keeps the native input in sync without a re-rendering, so the caret and
	 * the focus survive a value change - which matters here, because the field
	 * usually keeps the focus while one code after the other is scanned.
	 *
	 * A value set from the outside is not a change of the user: it fires no
	 * <code>change</code>, now or when the focus leaves.
	 */
	setValue(value: string): this {
		this.setProperty("value", value, true);
		this.lastChangeValue = this.getValue();

		const input = this.getInnerInput();
		if (input && input.value !== this.getValue()) {
			input.value = this.getValue();
		}

		return this;
	}

	private getInnerInput(): HTMLInputElement | null {
		return this.getDomRef("inner") as HTMLInputElement | null;
	}

	/**
	 * The inner input is what a scanner types into, so it is what gets the
	 * focus - <code>focus()</code> puts it there, which is worth calling after
	 * a dialog closes, so the next scan lands here.
	 */
	getFocusDomRef(): Element | null {
		return this.getInnerInput() ?? super.getFocusDomRef();
	}

	/**
	 * A label points at the native input, so a tap on the label puts the
	 * caret into the field.
	 */
	getIdForLabel(): string {
		return this.getId() + "-inner";
	}

	/**
	 * Decides on Enter whether what arrived came from a scanner.
	 */
	onkeydown(event: KeyboardEvent): void {
		const input = this.getInnerInput();

		if (!input) {
			return;
		}

		const key = this.detector.handleKey(event, {
			scanTimeout: this.getScanTimeout(),
			minLength: this.getMinLength(),
		});

		if (key !== ScanKey.Scan && key !== ScanKey.Enter) {
			return;
		}

		this.detector.reset();
		// no form submit either way, the control reports what happened
		event.preventDefault();

		if (key === ScanKey.Scan) {
			this.handleScan(input);
		} else {
			this.handOver();
		}
	}

	/**
	 * Reports a code that was typed by hand. Enter is how it is handed over,
	 * so it is reported every time - the same code entered a second time
	 * included.
	 */
	private handOver(): void {
		this.setProperty("value", this.getInnerInput()?.value ?? "", true);
		this.lastChangeValue = this.getValue();
		this.fireChange({ value: this.getValue() });
	}

	onBeforeRendering(): void {
		this.keyboardSupport.update();
	}

	onfocusin(): void {
		this.keyboardSupport.handleFocusIn();
	}

	onfocusout(event: FocusEvent): void {
		// what was typed on the on-screen keyboard alone is no change to the
		// browser, so it is reported from here
		if (this.keyboardSupport.handleFocusOut(event)) {
			this.commitChange();
		}
	}

	oninput(): void {
		const input = this.getInnerInput();

		if (input) {
			this.setProperty("value", input.value, true);
			this.fireLiveChange({ value: input.value });
		}
	}

	/**
	 * The browser's change, when the focus leaves after typing. Enter was
	 * handled on its own and kept from reaching the browser, which therefore
	 * still sees the field as changed - a value Enter has already reported is
	 * not reported again.
	 */
	onchange(): void {
		const input = this.getInnerInput();

		if (input) {
			this.setProperty("value", input.value, true);
		}
		this.commitChange();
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

	private handleScan(input: HTMLInputElement): void {
		const rawValue = input.value;
		const value = cutFrame(rawValue, this.getPrefix(), this.getSuffix());

		this.setValue(this.getClearOnScan() ? "" : value);
		this.fireScan({ value, rawValue });
	}

	/**
	 * A tap on the icon puts the focus into the field, and one into the field
	 * brings back an on-screen keyboard that was closed with Escape.
	 */
	ontap(event: Event): void {
		const target = event.target as HTMLElement | null;

		if (target?.classList.contains("sizedBarcodeInputIcon")) {
			this.focus();
		} else if (target === this.getInnerInput()) {
			this.keyboardSupport.open();
		}
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: BarcodeInput) {
			openField(rm, control, "sizedBarcodeInput");
			rm.openEnd();

			rm.voidStart("input", control.getId() + "-inner");
			rm.class("sizedBarcodeInputInner");
			renderLabels(rm, control);
			renderValueState(rm, control);
			rm.attr("type", "text");
			if (!control.getShowDeviceKeyboard() || control.keyboardSupport.canShow()) {
				rm.attr("inputmode", "none");
			}
			rm.attr("autocomplete", "off");
			// always written, an empty one included: patching an input puts
			// the value attribute into what the field shows
			rm.attr("value", control.getValue());
			if (control.getPlaceholder()) {
				rm.attr("placeholder", control.getPlaceholder());
			}
			if (!control.getEnabled()) {
				rm.attr("disabled", "disabled");
			} else if (!control.getEditable()) {
				rm.attr("readonly", "readonly");
			}
			rm.voidEnd();

			rm.openStart("span", control.getId() + "-icon");
			rm.class("sizedBarcodeInputIcon");
			rm.openEnd();
			rm.close("span");

			closeField(rm, control);
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(BarcodeInput.prototype);
