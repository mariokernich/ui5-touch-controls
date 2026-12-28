import HBox from "sap/m/HBox";
import Popover from "sap/m/Popover";
import VBox from "sap/m/VBox";
import { FlexRendertype, PlacementType } from "sap/m/library";
import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import DateFormat from "sap/ui/core/format/DateFormat";
import Button from "./Button";
import Text from "./Text";
import { getText } from "./i18n";
import FieldKeyboard from "./FieldKeyboard";
import {
	closeField,
	openField,
	renderExpandable,
	renderValueState,
	showExpanded,
} from "./field";
import { renderLabels } from "./labels";
import { ISized, SizeMode } from "./library";
import { getEffectiveSize } from "./size";

/** one entry of a column of the popover: the value, and the button for it */
interface ColumnEntry {
	value: number;
	button: Button;
}

/** the class that marks the entry of a column that is picked */
const SELECTED = "sizedTimePickerItemSelected";

/**
 * A simplified variant of <code>sap.m.TimePicker</code> for touch devices.
 *
 * The field is the one of {@link ui5.touch.controls.DatePicker} with a clock
 * icon, and the popover holds two columns of the library's own buttons - hours
 * and minutes - so a value is picked with one tap on a target that grows with
 * the <code>size</code> property. <code>sap.m.TimePicker</code> uses a slider
 * that has to be dragged, which is hard to hit precisely with a glove.
 *
 * Compared to <code>sap.m.TimePicker</code> the following simplifications
 * apply:
 * <ul>
 * <li>there are no seconds, no AM/PM column and no <code>support2400</code>:
 * the hours run from 0 to 23, and how they are shown is a matter of
 * <code>displayFormat</code></li>
 * <li><code>maskMode</code>, <code>displayFormatType</code>,
 * <code>textAlign</code>, <code>textDirection</code> and
 * <code>required</code> are not supported</li>
 * <li>picking updates the field right away and <code>change</code> is fired
 * once, when the popover closes</li>
 * </ul>
 *
 * @namespace ui5.touch.controls
 */
export default class TimePicker extends Control implements ISized {
	// Written by init, which the constructor of the base class calls - that is,
	// before the field declarations of this class are applied. Declared, it is
	// a type and nothing else, so nothing is written over what was put there.
	/** the popover with the on-screen keyboard, and what goes with it */
	private declare keyboardSupport: FieldKeyboard;
	private expanded = false;
	/** the value when the popover was opened, to fire change only on a change */
	private valueOnOpen = "";
	/** the entries of the hours column of the open popover */
	private hourEntries: ColumnEntry[] = [];
	/** the entries of the minutes column of the open popover */
	private minuteEntries: ColumnEntry[] = [];

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * The time as a string, in <code>valueFormat</code>.
			 */
			value: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * The time as a <code>Date</code> object. Only the time part is
			 * evaluated.
			 */
			dateValue: { type: "object", group: "Data", defaultValue: null },
			/**
			 * Format of <code>value</code>. This is what a model sees.
			 */
			valueFormat: { type: "string", group: "Data", defaultValue: "HH:mm" },
			/**
			 * Format shown in the field. Besides a pattern the styles
			 * <code>short</code>, <code>medium</code>, <code>long</code> and
			 * <code>full</code> are accepted, which follow the current locale.
			 */
			displayFormat: {
				type: "string",
				group: "Appearance",
				defaultValue: "HH:mm",
			},
			/**
			 * Step of the minutes column, e.g. <code>5</code> for a column of
			 * 00, 05, 10 ...
			 */
			minutesStep: { type: "int", group: "Misc", defaultValue: 1 },
			/**
			 * Placeholder text shown while the field is empty.
			 */
			placeholder: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the time can be changed by the user. A read-only
			 * time picker shows its value without the icon.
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
			 * Touch size of the field and of the entries in the columns.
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
			 * {@link #getShowKeyboard showKeyboard} is set.
			 *
			 * The keyboard types into this field, where the caret is or in place
			 * of what is selected. Its Enter key takes over what was typed and
			 * fires <code>change</code>. It gives way to the columns while
			 * those are open.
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
			/**
			 * The popover carrying the two columns.
			 */
			_popover: {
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
			 * Fired when the time is changed - after picking in the popover or
			 * by typing into the field.
			 */
			change: {
				parameters: {
					/**
					 * The new value, in <code>valueFormat</code>.
					 */
					value: { type: "string" },
					/**
					 * The new time, <code>null</code> when the field is empty or
					 * what was typed could not be parsed.
					 */
					dateValue: { type: "object" },
					/**
					 * Whether the field holds a time that could be parsed.
					 */
					valid: { type: "boolean" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $TimePickerSettings);
	constructor(id?: string, settings?: $TimePickerSettings);
	constructor(id?: string, settings?: $TimePickerSettings) {
		super(id, settings);
	}

	init(): void {
		this.keyboardSupport = new FieldKeyboard(this, {
			getInput: () => this.getInnerInput(),
			enter: () => {
				this.commitTypedValue();
				this.keyboardSupport.close();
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

	/** what the field opens is placed at its frame, not at the text below it */
	getPopupAnchorDomRef(): Element | null {
		return this.getDomRef("frame");
	}

	onBeforeRendering(): void {
		this.keyboardSupport.update();
	}

	// -----------------------------------------------------------------------
	// format helpers
	// -----------------------------------------------------------------------

	/**
	 * A style name is turned into a style instance, everything else is taken as
	 * a pattern - the same rule sap.m.TimePicker applies.
	 */
	private static getFormatter(format: string): DateFormat {
		if (["short", "medium", "long", "full"].includes(format)) {
			return DateFormat.getTimeInstance({ style: format });
		}

		return DateFormat.getTimeInstance({ pattern: format });
	}

	private getValueFormatter(): DateFormat {
		return TimePicker.getFormatter(this.getValueFormat());
	}

	private getDisplayFormatter(): DateFormat {
		return TimePicker.getFormatter(this.getDisplayFormat());
	}

	/** the text the field shows for the current time */
	private getDisplayValue(): string {
		const date = this.getDateValue() as Date | null;

		return date ? this.getDisplayFormatter().format(date) : "";
	}

	// -----------------------------------------------------------------------
	// value handling
	// -----------------------------------------------------------------------

	setValue(value: string): this {
		this.setProperty("value", value, true);

		const parsed = value
			? (this.getValueFormatter().parse(value) as Date | null)
			: null;
		this.setProperty("dateValue", parsed, true);
		this.syncInput();

		return this;
	}

	setDateValue(date: Date | null): this {
		this.setProperty("dateValue", date, true);
		this.setProperty(
			"value",
			date ? this.getValueFormatter().format(date) : "",
			true,
		);
		this.syncInput();

		return this;
	}

	/**
	 * Writes the formatted time into the native input without a re-rendering,
	 * so caret and focus survive.
	 */
	private syncInput(): void {
		const input = this.getInnerInput();
		const text = this.getDisplayValue();

		if (input && input.value !== text) {
			input.value = text;
		}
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
	 * A label points at the native input, so a tap on the label puts the
	 * caret into the field.
	 */
	getIdForLabel(): string {
		return this.getId() + "-inner";
	}

	private isInteractive(): boolean {
		return this.getEnabled() && this.getEditable();
	}

	/** the browser's change: Enter, or the focus leaving after typing */
	onchange(): void {
		const input = this.getInnerInput();

		if (input) {
			this.applyTypedValue(input.value);
		}
	}

	/**
	 * Takes over a text the browser has not reported as a change: what was
	 * typed on the on-screen keyboard is none to it.
	 */
	private commitTypedValue(): void {
		const input = this.getInnerInput();

		if (input && input.value !== this.getDisplayValue()) {
			this.applyTypedValue(input.value);
		}
	}

	onfocusin(): void {
		// what the field opened hands the focus back when it closes, and who
		// has just picked something there does not want to type
		if (!this.expanded) {
			this.keyboardSupport.handleFocusIn();
		}
	}

	onfocusout(event: FocusEvent): void {
		if (this.keyboardSupport.handleFocusOut(event)) {
			this.commitTypedValue();
		}
	}

	/**
	 * Takes what the user typed. An empty field clears the time, anything that
	 * cannot be parsed puts the field back and is reported as invalid.
	 */
	private applyTypedValue(text: string): void {
		if (!text.trim()) {
			this.setDateValue(null);
			this.fireChange({ value: "", dateValue: null, valid: true });
			return;
		}

		const parsed = this.getDisplayFormatter().parse(text) as Date | null;

		if (!parsed) {
			this.syncInput();
			this.fireChange({
				value: this.getValue(),
				dateValue: this.getDateValue(),
				valid: false,
			});
			return;
		}

		this.setDateValue(parsed);
		this.fireChange({
			value: this.getValue(),
			dateValue: this.getDateValue(),
			valid: true,
		});
	}

	// -----------------------------------------------------------------------
	// interaction
	// -----------------------------------------------------------------------

	/**
	 * Only the icon opens the columns - a tap into the text is meant for the
	 * caret.
	 */
	ontap(event: Event): void {
		if (!this.isInteractive()) {
			return;
		}

		const target = event.target as HTMLElement | null;

		if (target?.classList.contains("sizedTimePickerIcon")) {
			if (this.expanded) {
				this.getPopover().close();
			} else {
				this.openPicker();
			}
		} else if (target === this.getInnerInput()) {
			// brings back a keyboard that was closed with Escape
			this.keyboardSupport.open();
		}
	}

	onsapshow(event: KeyboardEvent): void {
		// F4 / ALT+ARROW DOWN, as in sap.m
		event.preventDefault();

		if (this.isInteractive() && !this.expanded) {
			this.openPicker();
		}
	}

	/** the time the columns currently point at, defaulting to the full hour */
	private getPickedTime(): Date {
		const date = this.getDateValue() as Date | null;

		if (date) {
			return new Date(date.getTime());
		}

		const now = new Date();
		now.setMinutes(0, 0, 0);

		return now;
	}

	private openPicker(): void {
		if (!this.getDomRef()) {
			return;
		}

		// what was typed counts, and there is no room for both
		this.commitTypedValue();
		this.keyboardSupport.close();

		this.valueOnOpen = this.getValue();

		const popover = this.getPopover();

		popover.destroyContent();
		popover.addContent(this.createColumns());

		// The first hour would get the focus otherwise, and Safari scrolls to
		// what has it once more after the popover has opened.
		const hour = this.hourEntries[this.getPickedTime().getHours()];
		popover.setInitialFocus(hour.button);

		this.setExpanded(true);
		popover.openBy(this);
	}

	private createColumns(): VBox {
		const size = this.getSize();
		const step = Math.max(1, this.getMinutesStep());

		const hours: number[] = [];
		for (let hour = 0; hour < 24; hour++) {
			hours.push(hour);
		}

		const minutes: number[] = [];
		for (let minute = 0; minute < 60; minute += step) {
			minutes.push(minute);
		}

		const createEntries = (
			values: number[],
			apply: (value: number) => void,
		): ColumnEntry[] =>
			values.map((value) => ({
				value: value,
				button: new Button({
					text: `${value}`.padStart(2, "0"),
					size: size,
					width: "100%",
					press: () => {
						apply(value);
					},
				}).addStyleClass("sizedTimePickerItem"),
			}));

		const createColumn = (entries: ColumnEntry[]): VBox =>
			new VBox({
				renderType: FlexRendertype.Bare,
				items: entries.map((entry) => entry.button),
			}).addStyleClass("sizedTimePickerColumn");

		this.hourEntries = createEntries(hours, (hour) => {
			this.pick(hour, this.getPickedTime().getMinutes());
		});
		this.minuteEntries = createEntries(minutes, (minute) => {
			this.pick(this.getPickedTime().getHours(), minute);
		});
		this.markSelection();

		return new VBox({
			renderType: FlexRendertype.Bare,
			items: [
				new HBox({
					renderType: FlexRendertype.Bare,
					items: [
						new Text({
							text: getText("TIMEPICKER_HOURS"),
							size: size,
						}).addStyleClass("sizedTimePickerHeader"),
						new Text({
							text: getText("TIMEPICKER_MINUTES"),
							size: size,
						}).addStyleClass("sizedTimePickerHeader"),
					],
				}).addStyleClass("sizedTimePickerHeaders"),
				new HBox({
					renderType: FlexRendertype.Bare,
					items: [
						createColumn(this.hourEntries),
						createColumn(this.minuteEntries),
					],
				}).addStyleClass("sizedTimePickerColumns"),
			],
		}).addStyleClass("sizedTimePickerClock");
	}

	/**
	 * Marks the entries of the time that is picked. With a step the picked
	 * minute may sit between two entries, and the nearest one is marked.
	 *
	 * Only the style classes change, the columns are not rendered again - so
	 * they stay where the user scrolled them to.
	 */
	private markSelection(): void {
		const picked = this.getPickedTime();
		const minute = picked.getMinutes();
		const nearest = this.minuteEntries.reduce<ColumnEntry | undefined>(
			(best, entry) =>
				!best || Math.abs(entry.value - minute) < Math.abs(best.value - minute)
					? entry
					: best,
			undefined,
		);

		for (const entry of this.hourEntries) {
			entry.button.toggleStyleClass(SELECTED, entry.value === picked.getHours());
		}
		for (const entry of this.minuteEntries) {
			entry.button.toggleStyleClass(SELECTED, entry === nearest);
		}
	}

	/**
	 * Takes over the picked hour and minute. The change event waits for the
	 * popover to close.
	 */
	private pick(hours: number, minutes: number): void {
		const date = this.getPickedTime();
		date.setHours(hours, minutes, 0, 0);

		this.setDateValue(date);
		this.markSelection();
	}

	/** brings the selected entry of both columns into view */
	private scrollToSelection(): void {
		const popover = this.getPopover().getDomRef();

		for (const column of popover?.querySelectorAll<HTMLElement>(
			".sizedTimePickerColumn",
		) ?? []) {
			const selected = column.querySelector<HTMLElement>(`.${SELECTED}`);

			if (selected) {
				column.scrollTop =
					selected.offsetTop -
					column.clientHeight / 2 +
					selected.offsetHeight / 2;
			}
		}
	}

	private getPopover(): Popover {
		let popover = this.getAggregation("_popover") as Popover | null;

		if (!popover) {
			popover = new Popover(this.getId() + "-popover", {
				showHeader: false,
				showArrow: false,
				placement: PlacementType.VerticalPreferredBottom,
				afterOpen: () => {
					this.scrollToSelection();
				},
				afterClose: () => {
					this.onPopoverClosed();
				},
			});
			popover.addStyleClass("sizedTimePickerPopover");
			this.setAggregation("_popover", popover, true);
		}

		return popover;
	}

	private onPopoverClosed(): void {
		this.setExpanded(false);
		this.hourEntries = [];
		this.minuteEntries = [];

		if (this.getValue() !== this.valueOnOpen) {
			this.fireChange({
				value: this.getValue(),
				dateValue: this.getDateValue(),
				valid: true,
			});
		}
	}

	/**
	 * Shows whether the columns are open, without a re-rendering. The renderer
	 * reads the same state, so a rendering while they are open keeps it.
	 */
	private setExpanded(expanded: boolean): void {
		this.expanded = expanded;
		showExpanded(this, "sizedTimePicker", expanded, `${this.getId()}-popover`);
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: TimePicker) {
			const editable = control.getEditable();

			openField(rm, control, "sizedTimePicker", control.expanded);
			rm.openEnd();

			rm.voidStart("input", control.getId() + "-inner");
			rm.class("sizedTimePickerInner");
			renderExpandable(
				rm,
				"listbox",
				control.expanded,
				`${control.getId()}-popover`,
			);
			renderLabels(rm, control);
			renderValueState(rm, control);
			rm.attr("type", "text");
			if (control.keyboardSupport.canShow()) {
				// the keyboard of the field is on the screen, the one of the
				// device would cover it
				rm.attr("inputmode", "none");
			}
			rm.attr("autocomplete", "off");

			// always written, an empty one included: patching an input puts
			// the value attribute into what the field shows
			rm.attr("value", control.getDisplayValue());
			if (control.getPlaceholder()) {
				rm.attr("placeholder", control.getPlaceholder());
			}
			if (!control.getEnabled()) {
				rm.attr("disabled", "disabled");
			} else if (!editable) {
				rm.attr("readonly", "readonly");
			}
			rm.voidEnd();

			if (editable) {
				rm.openStart("span", control.getId() + "-icon");
				rm.class("sizedTimePickerIcon");
				rm.openEnd();
				rm.close("span");
			}

			closeField(rm, control);
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(TimePicker.prototype);
