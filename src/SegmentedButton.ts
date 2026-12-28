import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { MetadataOptions } from "sap/ui/core/Element";
import Button from "./Button";
import SegmentedButtonItem from "./SegmentedButtonItem";
import { renderLabels } from "./labels";
import { ISized, SizeMode } from "./library";
import { getEffectiveSize } from "./size";

/**
 * A simplified variant of <code>sap.m.SegmentedButton</code> for touch devices.
 *
 * Shows the items as a row of joined buttons of which exactly one is selected.
 * Every segment is one of the library's own buttons, so the central
 * <code>size</code> property (<code>S</code>-<code>6XL</code>) applies to the
 * whole group.
 *
 * Compared to <code>sap.m.SegmentedButton</code> the following simplifications
 * apply:
 * <ul>
 * <li>segments are as wide as their content; set <code>width</code> on the
 * control to spread them evenly, or on a single item to size that segment</li>
 * <li>a <code>selectedKey</code> without a matching item falls back to the
 * first item instead of leaving the selection unchanged</li>
 * <li>for a screen reader the segments are buttons in a group, of which the
 * selected one is pressed, where sap.m makes them the options of a list</li>
 * <li>the deprecated <code>buttons</code> aggregation and the alternative
 * rendering as a <code>sap.m.Select</code> in narrow containers are not
 * supported</li>
 * </ul>
 *
 * @namespace ui5.touch.controls
 */
export default class SegmentedButton extends Control implements ISized {
	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		defaultAggregation: "items",
		properties: {
			/**
			 * Width of the whole control. If set, the segments share it evenly.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: null,
			},
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Key of the selected item. Defaults to the first item.
			 */
			selectedKey: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Touch size applied to all segments together.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
		},
		aggregations: {
			/**
			 * The segments of the control.
			 */
			items: {
				type: "ui5.touch.controls.SegmentedButtonItem",
				multiple: true,
				singularName: "item",
			},
			/**
			 * Internal buttons, one per visible item.
			 */
			_buttons: {
				type: "ui5.touch.controls.Button",
				multiple: true,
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
			 * Fired when the user selects another segment. A press on the
			 * segment that is already selected only fires the
			 * <code>press</code> of its item.
			 */
			selectionChange: {
				parameters: {
					/**
					 * The selected item.
					 */
					item: { type: "ui5.touch.controls.SegmentedButtonItem" },
					/**
					 * The key of the selected item.
					 */
					key: { type: "string" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $SegmentedButtonSettings);
	constructor(id?: string, settings?: $SegmentedButtonSettings);
	constructor(id?: string, settings?: $SegmentedButtonSettings) {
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
	 * A form makes its content as wide as the cell it is in. The segments stay
	 * as wide as their texts, like those of <code>sap.m.SegmentedButton</code>;
	 * <code>width</code> spreads them over the cell.
	 */
	getFormDoNotAdjustWidth(): boolean {
		return true;
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: SegmentedButton) {
			const width = control.getWidth();

			rm.openStart("div", control);
			rm.class("sizedSegmentedButton");
			if (width) {
				// with an explicit width the segments share it evenly
				rm.class("sizedSegmentedButtonEqual");
				rm.style("width", width);
			}
			// without a role the control could not carry a name; sap.m makes it
			// a listbox, which may hold options only, and these are buttons
			rm.attr("role", "group");
			renderLabels(rm, control);
			rm.openEnd();

			control.getButtons().forEach(function (button) {
				rm.renderControl(button);
			});

			rm.close("div");
		},
	};

	onBeforeRendering(): void {
		this.syncButtons();
	}

	private getButtons(): Button[] {
		return this.getAggregation("_buttons", []) as Button[];
	}

	/**
	 * Returns the items that are currently shown.
	 */
	private getVisibleItems(): SegmentedButtonItem[] {
		return this.getItems().filter((item) => item.getVisible());
	}

	/**
	 * Returns the key that is actually selected. If the selected key does not
	 * belong to any item, the first item is selected instead.
	 */
	private resolveSelectedKey(items: SegmentedButtonItem[]): string {
		const selectedKey = this.getSelectedKey();

		if (items.some((item) => item.getKey() === selectedKey)) {
			return selectedKey;
		}

		const fallback = items.length > 0 ? items[0].getKey() : "";
		// the control is about to be rendered anyway, so the property is
		// corrected without triggering another rendering
		this.setProperty("selectedKey", fallback, true);

		return fallback;
	}

	/**
	 * Brings the internal buttons in line with the items: one button per
	 * visible item, carrying its text, icon and selection state.
	 */
	private syncButtons(): void {
		const items = this.getVisibleItems();
		const selectedKey = this.resolveSelectedKey(items);
		const enabled = this.getEnabled();
		const size = this.getSize();
		const buttons = this.getButtons();

		while (buttons.length > items.length) {
			const button = buttons[buttons.length - 1];
			buttons.pop();
			this.removeAggregation("_buttons", button, true);
			button.destroy();
		}

		while (buttons.length < items.length) {
			const button = new Button(`${this.getId()}-button-${buttons.length}`, {
				press: () => {
					this.handlePress(button);
				},
			});
			buttons.push(button);
			this.addAggregation("_buttons", button, true);
		}

		items.forEach((item, index) => {
			const button = buttons[index];
			const selected = item.getKey() === selectedKey;

			button.setText(item.getText());
			button.setIcon(item.getIcon());
			// all there is to name a segment that shows nothing but an icon
			button.setTooltip(item.getTooltip_AsString() ?? "");
			button.setEnabled(enabled && item.getEnabled());
			button.setSize(size);
			button.setWidth(item.getWidth());
			button.setProperty("_pressed", selected);
			button.toggleStyleClass("sizedSegmentedButtonSelected", selected);
		});
	}

	/**
	 * Selects the item belonging to the pressed button.
	 */
	private handlePress(button: Button): void {
		const item = this.getVisibleItems()[this.getButtons().indexOf(button)];

		if (!item || !this.getEnabled() || !item.getEnabled()) {
			return;
		}

		// the item hears about every press, the control only about a press
		// that changed the selection - like in sap.m
		item.firePress();

		if (item.getKey() !== this.getSelectedKey()) {
			this.setSelectedKey(item.getKey());
			this.fireSelectionChange({ item: item, key: item.getKey() });
		}
	}
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(SegmentedButton.prototype);
