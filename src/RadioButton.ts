import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import { renderLabels } from "./labels";
import { ISized, SizeMode, sizeClass } from "./library";
import { getEffectiveSize } from "./size";

/**
 * The event UI5 hands to the event handlers, narrowed to what is used here.
 * <code>setMarked</code> is added by the framework so that an enclosing
 * control can tell that the event has already been handled.
 */
interface MarkableEvent extends Event {
	setMarked(prefix?: string): void;
}

/**
 * A simplified variant of <code>sap.m.RadioButton</code> for touch devices.
 *
 * Circle, dot, label and the surrounding hit area all scale with the library's
 * central <code>size</code> property (<code>S</code>-<code>6XL</code>). At size
 * <code>M</code> the geometry matches <code>sap.m.RadioButton</code>.
 *
 * Buttons that share a <code>groupName</code> are mutually exclusive, exactly
 * as in sap.m. Inside a {@link ui5.touch.controls.RadioButtonGroup} the group
 * takes care of that and overwrites the name.
 *
 * Compared to <code>sap.m.RadioButton</code> the following simplifications
 * apply:
 * <ul>
 * <li><code>activeHandling</code>, <code>useEntireWidth</code>,
 * <code>valueStateText</code>, <code>textAlign</code> and
 * <code>textDirection</code> are not supported</li>
 * <li>the circle is drawn with CSS instead of an SVG, and the label is a plain
 * element instead of a <code>sap.m.Label</code>: the control carries
 * <code>role="radio"</code> and <code>aria-checked</code> itself</li>
 * <li>where sap.m gives the same element a different color or proportion per
 * theme - the label color and the size of the dot - the Horizon value is used,
 * Horizon being the default theme of current UI5 versions</li>
 * </ul>
 *
 * @namespace ui5.touch.controls
 */
export default class RadioButton extends Control implements ISized {
	/**
	 * All rendered radio buttons, so the ones of a group can be found when one
	 * of them is selected. A weak set would not be iterable, so the buttons
	 * remove themselves in exit().
	 */
	private static readonly instances = new Set<RadioButton>();

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * Whether the radio button is selected.
			 */
			selected: { type: "boolean", group: "Data", defaultValue: false },
			/**
			 * Name of the group the button belongs to. Only one button of a
			 * group can be selected at a time.
			 */
			groupName: {
				type: "string",
				group: "Behavior",
				defaultValue: "sapMRbDefaultGroup",
			},
			/**
			 * The label shown next to the circle.
			 */
			text: { type: "string", group: "Appearance", defaultValue: "" },
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the button can be selected by the user.
			 */
			editable: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Visualizes the validation state, e.g. Error, Warning, Success,
			 * Information. Only shown while the control is enabled and editable.
			 */
			valueState: {
				type: "sap.ui.core.ValueState",
				group: "Appearance",
				defaultValue: ValueState.None,
			},
			/**
			 * Defines whether the label wraps. Without it a long label is
			 * truncated with an ellipsis.
			 */
			wrapping: { type: "boolean", group: "Appearance", defaultValue: false },
			/**
			 * Width of the control.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: null,
			},
			/**
			 * Touch size of the control.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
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
			 * Fired when the user selects the button. Deselecting happens by
			 * selecting another button of the group, so the event is not fired
			 * for the button that loses its selection.
			 */
			select: {
				parameters: {
					/**
					 * The new selection state, always <code>true</code>.
					 */
					selected: { type: "boolean" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $RadioButtonSettings);
	constructor(id?: string, settings?: $RadioButtonSettings);
	constructor(id?: string, settings?: $RadioButtonSettings) {
		super(id, settings);
		RadioButton.instances.add(this);
	}

	/**
	 * The size of the control: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	exit(): void {
		RadioButton.instances.delete(this);
	}

	/**
	 * A form makes its content as wide as the cell it is in. A radio button
	 * without a text is nothing but its circle and keeps its width, like
	 * <code>sap.m.RadioButton</code>.
	 */
	getFormDoNotAdjustWidth(): boolean {
		return !this.getText();
	}

	ontap(event?: MarkableEvent): void {
		if (this.select()) {
			// tell an enclosing control (e.g. a list item) that the tap has
			// already been handled here
			event?.setMarked();
		}
	}

	/**
	 * SPACE would scroll the page, so the default is suppressed on key down and
	 * the button is selected on key up - like sap.m.RadioButton.
	 */
	onsapspace(event: KeyboardEvent): void {
		event.preventDefault();
	}

	onkeyup(event: KeyboardEvent): void {
		if (event.key === " " && !event.shiftKey) {
			event.preventDefault();
			this.select();
		}
	}

	/**
	 * Selects the button and deselects the other buttons of its group. Returns
	 * whether the selection changed.
	 */
	private select(): boolean {
		if (!this.getEnabled() || !this.getEditable() || this.getSelected()) {
			return false;
		}

		this.setSelected(true);
		this.fireSelect({ selected: true });

		return true;
	}

	setSelected(selected: boolean): this {
		this.setProperty("selected", selected);

		if (selected) {
			const groupName = this.getGroupName();

			for (const button of RadioButton.instances) {
				if (button !== this && button.getGroupName() === groupName) {
					button.setProperty("selected", false);
				}
			}
		}

		return this;
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: RadioButton) {
			const enabled = control.getEnabled();
			const editable = control.getEditable();
			const interactive = enabled && editable;
			const selected = control.getSelected();
			const valueState = control.getValueState();
			const text = control.getText();
			const wrapping = control.getWrapping();

			// same geometry as the check box: the circle sits in a square hit
			// area, so the row is twice as high as the circle

			rm.openStart("div", control);
			rm.class("sizedRadioButton");
			rm.class(sizeClass(control.getSize()));

			if (!enabled) {
				rm.class("sizedRadioButtonDisabled");
			} else if (!editable) {
				rm.class("sizedRadioButtonReadonly");
			}
			if (wrapping) {
				rm.class("sizedRadioButtonWrapping");
			}
			if (valueState !== ValueState.None && interactive) {
				rm.class("sizedRadioButtonState");
				rm.class(`sizedRadioButton${valueState}`);
			}

			if (control.getWidth()) {
				rm.style("width", control.getWidth());
			}

			rm.attr("role", "radio");
			rm.attr("aria-checked", `${selected}`);
			renderLabels(rm, control, text ? control.getId() + "-label" : undefined);
			// a radio button has no read-only state for a screen reader, so one
			// that cannot be changed is told as disabled - as in sap.m
			if (!interactive || !editable) {
				rm.attr("aria-disabled", "true");
			}
			// A read-only control can be reached as well, or nobody at a keyboard
			// gets to know what it says. A disabled one cannot, and has no -1
			// either, with which a tap would put the focus on it.
			if (enabled) {
				rm.attr("tabindex", "0");
			}
			rm.openEnd();

			rm.openStart("div", control.getId() + "-circle");
			rm.class("sizedRadioButtonCircle");
			if (selected) {
				rm.class("sizedRadioButtonSelected");
			}
			rm.openEnd();
			rm.close("div");

			if (text) {
				rm.openStart("span", control.getId() + "-label");
				rm.class("sizedRadioButtonLabel");
				rm.openEnd();
				rm.text(text);
				rm.close("span");
			}

			rm.close("div");
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(RadioButton.prototype);
