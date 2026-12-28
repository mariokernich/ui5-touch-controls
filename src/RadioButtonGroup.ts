import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import RadioButton from "./RadioButton";
import { renderStateText, renderValueState } from "./field";
import { renderLabels } from "./labels";
import { ISized, SizeMode, sizeClass } from "./library";
import { getEffectiveSize } from "./size";

/**
 * A simplified variant of <code>sap.m.RadioButtonGroup</code> for touch
 * devices.
 *
 * Arranges {@link ui5.touch.controls.RadioButton}s in the given number of
 * columns and keeps exactly one of them selected. Size, enabled state,
 * editability and value state are handed down to the buttons, so they only
 * have to be set once on the group.
 *
 * Compared to <code>sap.m.RadioButtonGroup</code> the following
 * simplifications apply:
 * <ul>
 * <li><code>selectedButton</code> and <code>textDirection</code> are not
 * supported - the selection is addressed through
 * <code>selectedIndex</code></li>
 * <li>the buttons are laid out with a CSS grid, so a column keeps its width
 * even when a button in another row is longer</li>
 * </ul>
 *
 * @namespace ui5.touch.controls
 */
export default class RadioButtonGroup extends Control implements ISized {
	/** buttons whose select event is already forwarded to the group */
	private readonly wired = new WeakSet<RadioButton>();

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		defaultAggregation: "buttons",
		properties: {
			/**
			 * Number of columns the buttons are distributed over.
			 */
			columns: { type: "int", group: "Appearance", defaultValue: 1 },
			/**
			 * Index of the selected button, <code>-1</code> for no selection.
			 */
			selectedIndex: { type: "int", group: "Data", defaultValue: 0 },
			/**
			 * Indicates whether the user can interact with the buttons.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the selection can be changed by the user.
			 */
			editable: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Visualizes the validation state of all buttons.
			 */
			valueState: {
				type: "sap.ui.core.ValueState",
				group: "Appearance",
				defaultValue: ValueState.None,
			},
			/**
			 * The text below the buttons that explains the
			 * <code>valueState</code>, e.g. what is wrong with the choice.
			 */
			valueStateText: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Width of the group.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: null,
			},
			/**
			 * Touch size of all buttons of the group.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
		},
		aggregations: {
			/**
			 * The buttons of the group.
			 */
			buttons: {
				type: "ui5.touch.controls.RadioButton",
				multiple: true,
				singularName: "button",
				bindable: "bindable",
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
			 * Fired when the user selects another button.
			 */
			select: {
				parameters: {
					/**
					 * Index of the selected button.
					 */
					selectedIndex: { type: "int" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $RadioButtonGroupSettings);
	constructor(id?: string, settings?: $RadioButtonGroupSettings);
	constructor(id?: string, settings?: $RadioButtonGroupSettings) {
		super(id, settings);
	}

	/**
	 * The size of the control: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	/**
	 * Returns the selected button, or <code>null</code> when the index points
	 * nowhere.
	 */
	getSelectedButton(): RadioButton | null {
		return this.getButtons()[this.getSelectedIndex()] ?? null;
	}

	onBeforeRendering(): void {
		const size = this.getSize();
		// the group's own setting only: a disabled container around the group
		// reaches the buttons through getEnabled, and written into them it
		// would outlast the container being enabled again until the next
		// rendering
		const enabled = this.getProperty("enabled") as boolean;
		const editable = this.getEditable();
		const valueState = this.getValueState();
		const selectedIndex = this.getSelectedIndex();

		this.getButtons().forEach((button, index) => {
			// the group owns these properties, a button inside a group is not
			// configured on its own
			button.setGroupName(this.getId());
			button.setSize(size);
			button.setEnabled(enabled);
			button.setEditable(editable);
			button.setValueState(valueState);
			button.setSelected(index === selectedIndex);

			if (!this.wired.has(button)) {
				this.wired.add(button);
				button.attachSelect(() => {
					this.onButtonSelect(button);
				});
			}
		});
	}

	private onButtonSelect(button: RadioButton): void {
		const index = this.getButtons().indexOf(button);

		if (index === -1 || index === this.getSelectedIndex()) {
			return;
		}

		this.setProperty("selectedIndex", index, true);
		this.fireSelect({ selectedIndex: index });
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: RadioButtonGroup) {
			const columns = Math.max(1, control.getColumns());

			rm.openStart("div", control);
			rm.class("sizedRadioButtonGroup");
			rm.class(sizeClass(control.getSize()));
			rm.style("grid-template-columns", `repeat(${columns}, auto)`);
			if (control.getWidth()) {
				rm.style("width", control.getWidth());
			}
			rm.attr("role", "radiogroup");
			renderLabels(rm, control);
			renderValueState(rm, control);
			rm.openEnd();

			control.getButtons().forEach((button) => {
				rm.renderControl(button);
			});
			renderStateText(rm, control);

			rm.close("div");
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(RadioButtonGroup.prototype);
