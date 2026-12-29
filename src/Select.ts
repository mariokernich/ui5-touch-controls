import type ResponsivePopover from "sap/m/ResponsivePopover";
import Device from "sap/ui/Device";
import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import type Item from "sap/ui/core/Item";
import RenderManager from "sap/ui/core/RenderManager";
import { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import { getText } from "./i18n";
import {
	closeField,
	openField,
	renderExpandable,
	renderValueState,
	showExpanded,
} from "./field";
import { renderLabels } from "./labels";
import { ISized, SizeMode } from "./library";
import {
	createPickerList,
	createPickerPopover,
	getPickerListId,
	getStartRow,
	setPickerHeader,
} from "./picker";
import { getEffectiveSize } from "./size";

/**
 * A simplified variant of <code>sap.m.Select</code> for touch devices.
 *
 * The field looks like <code>ui5.touch.controls.Input</code> with an arrow at
 * its end, and it is filled with plain <code>sap.ui.core.Item</code> elements,
 * so an existing <code>sap.m.Select</code> can be exchanged without touching
 * the items.
 *
 * The list opens in a popover that is built from the library's own buttons, so
 * the rows are as big as the field and can be hit with a finger - which is the
 * main reason for the control: the native drop-down list of
 * <code>sap.m.Select</code> keeps its standard row height no matter how large
 * the field is.
 *
 * Compared to <code>sap.m.Select</code> the following simplifications apply:
 * <ul>
 * <li><code>type</code> (<code>IconOnly</code>), <code>icon</code>,
 * <code>name</code>, <code>maxWidth</code>, <code>autoAdjustWidth</code>,
 * <code>showSecondaryValues</code>, <code>wrapItemsText</code>,
 * <code>valueStateText</code>, <code>textAlign</code>,
 * <code>textDirection</code> and <code>required</code> are not supported</li>
 * <li>the items are grouped neither by <code>sap.ui.core.SeparatorItem</code>
 * nor by <code>sap.ui.core.ListItem</code>: only <code>key</code> and
 * <code>text</code> are evaluated</li>
 * </ul>
 *
 * On a phone the list takes the whole screen, the way
 * <code>sap.m.Select</code> does, and is left again by the Cancel button in
 * its bar.
 *
 * <kbd>Enter</kbd>, <kbd>Space</kbd> and <kbd>Arrow Down</kbd> open the list
 * like a tap does, and the focus goes to the selected row. The arrow keys,
 * <kbd>Home</kbd>, <kbd>End</kbd> and <kbd>Tab</kbd> move it from row to row,
 * <kbd>Enter</kbd> and <kbd>Space</kbd> pick the row that has it. A screen
 * reader finds a listbox with options and hears which one is selected.
 *
 * @namespace ui5.touch.controls
 */
export default class Select extends Control implements ISized {
	/** whether the list is open, which the field shows as well */
	private expanded = false;

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		defaultAggregation: "items",
		properties: {
			/**
			 * Key of the selected item. Without a match the first item is
			 * selected, see <code>forceSelection</code>.
			 */
			selectedKey: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Defines whether the selection can be changed by the user. A
			 * read-only select shows its value without the arrow.
			 */
			editable: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Selects the first item when <code>selectedKey</code> matches no
			 * item.
			 */
			forceSelection: {
				type: "boolean",
				group: "Behavior",
				defaultValue: true,
			},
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
			 * The heading over the list on a phone, where the list takes the
			 * whole screen and the field it belongs to is behind it. An empty
			 * title falls back to <code>Select</code> in the language the
			 * application runs in, the way <code>sap.m.Select</code> does.
			 *
			 * Nothing is shown of it on a larger screen: there the list is a
			 * popover on the field and needs no heading to say what it is.
			 */
			pickerTitle: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Touch size of the field and of the rows in the list.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
		},
		aggregations: {
			/**
			 * The items of the select.
			 */
			items: {
				type: "sap.ui.core.Item",
				multiple: true,
				singularName: "item",
				bindable: "bindable",
			},
			/**
			 * The popover carrying the list.
			 */
			_popover: {
				type: "sap.m.ResponsivePopover",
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
			 * Fired when the user selects another item.
			 */
			change: {
				parameters: {
					/**
					 * The selected item.
					 */
					selectedItem: { type: "sap.ui.core.Item" },
					/**
					 * The key of the selected item.
					 */
					selectedKey: { type: "string" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $SelectSettings);
	constructor(id?: string, settings?: $SelectSettings);
	constructor(id?: string, settings?: $SelectSettings) {
		super(id, settings);
	}

	/**
	 * The size of the field: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	/** what the field opens is placed at its frame, not at the text below it */
	getPopupAnchorDomRef(): Element | null {
		return this.getDomRef("frame");
	}

	/**
	 * The frame is what the user tabs to; the text of the value state is below
	 * it.
	 */
	getFocusDomRef(): Element | null {
		return this.getDomRef("frame") ?? super.getFocusDomRef();
	}

	/**
	 * Returns the item the control currently shows, or <code>null</code> when
	 * nothing is selected.
	 */
	getSelectedItem(): Item | null {
		const items = this.getItems();
		const selectedKey = this.getSelectedKey();
		const item = items.find((candidate) => candidate.getKey() === selectedKey);

		if (item) {
			return item;
		}

		return this.getForceSelection() && items.length > 0 ? items[0] : null;
	}

	onBeforeRendering(): void {
		const item = this.getSelectedItem();

		if (item && item.getKey() !== this.getSelectedKey()) {
			// forceSelection has stepped in, so the property is brought in line
			// with what is about to be rendered - silently, the control is
			// being rendered anyway
			this.setProperty("selectedKey", item.getKey(), true);
		}
	}

	/** the text of the value state below the field opens nothing */
	ontap(event: Event): void {
		if (this.getDomRef("frame")?.contains(event.target as Node | null)) {
			this.togglePicker();
		}
	}

	onsapenter(event: Event): void {
		// A button is pressed by the second half of the key, the keypress. On
		// UI5 1.140 the selected row has the focus by then, and would be picked
		// by the Enter that opens the list.
		event.preventDefault();
		this.togglePicker();
	}

	onsapspace(event: KeyboardEvent): void {
		// SPACE would scroll the page
		event.preventDefault();
		this.togglePicker();
	}

	onsapdown(event: Event): void {
		if (this.isInteractive() && !this.expanded) {
			// the arrow key would scroll the page
			event.preventDefault();
			this.openPicker();
		}
	}

	/**
	 * A label can only point at a native field, which the select is not. It
	 * points at a hidden one instead, which hands the focus on to the select.
	 */
	getIdForLabel(): string {
		return this.getId() + "-labelTarget";
	}

	onfocusin(event: FocusEvent): void {
		if ((event.target as HTMLElement | null)?.id === this.getIdForLabel()) {
			this.focus();
		}
	}

	private isInteractive(): boolean {
		return this.getEnabled() && this.getEditable();
	}

	private togglePicker(): void {
		if (!this.isInteractive()) {
			return;
		}

		if (this.expanded) {
			this.getPopover().close();
		} else {
			this.openPicker();
		}
	}

	private openPicker(): void {
		const dom = this.getDomRef("frame") as HTMLElement | null;

		if (!dom) {
			return;
		}

		const popover = this.getPopover();

		// before the new list, which has the same id
		popover.destroyContent();
		const list = createPickerList(this, this.getItems(), {
			size: this.getSize(),
			selectedItem: this.getSelectedItem(),
			select: (item) => {
				this.selectItem(item);
			},
		});
		popover.addContent(list);
		// The browser scrolls to what gets the focus, so a long list opens where
		// the selected row is. Scrolling it by hand would not last: Safari on an
		// iPhone goes back to the focus once the popover is open.
		popover.setInitialFocus(getStartRow(list) ? list : "");

		if (Device.system.phone) {
			// built anew every time, so it carries the size the control has now
			setPickerHeader(
				popover,
				this.getPickerTitle() || getText("PICKER_TITLE"),
				getText("SELECT_CANCEL"),
				this.getSize(),
			);
		} else {
			// the list should be at least as wide as the field, like in sap.m -
			// on a phone the picker takes the screen and there is nothing to
			// widen
			popover.setContentWidth(`${dom.offsetWidth}px`);
		}

		this.setExpanded(true);
		popover.openBy(this);
	}

	private selectItem(item: Item): void {
		const changed = item !== this.getSelectedItem();

		this.setSelectedKey(item.getKey());
		this.getPopover().close();

		if (changed) {
			this.fireChange({ selectedItem: item, selectedKey: item.getKey() });
		}
	}

	private getPopover(): ResponsivePopover {
		return (
			(this.getAggregation("_popover") as ResponsivePopover | null) ??
			createPickerPopover(this, {
				styleClass: "sizedSelectPopover",
				afterClose: () => {
					this.setExpanded(false);
				},
			})
		);
	}

	/**
	 * Shows whether the list is open, without a re-rendering. The renderer
	 * reads the same state, so a rendering while the list is open keeps it.
	 */
	private setExpanded(expanded: boolean): void {
		this.expanded = expanded;
		showExpanded(this, "sizedSelect", expanded, getPickerListId(this));
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: Select) {
			const enabled = control.getEnabled();
			const editable = control.getEditable();
			const selectedItem = control.getSelectedItem();

			openField(rm, control, "sizedSelect", control.expanded);
			renderExpandable(rm, "listbox", control.expanded, getPickerListId(control));
			renderLabels(rm, control);
			renderValueState(rm, control);
			if (!enabled) {
				rm.attr("aria-disabled", "true");
			} else if (!editable) {
				rm.attr("aria-readonly", "true");
			}
			// A read-only control can be reached as well, or nobody at a keyboard
			// gets to know what it says. A disabled one cannot, and has no -1
			// either, with which a tap would put the focus on it.
			if (enabled) {
				rm.attr("tabindex", "0");
			}
			rm.openEnd();

			// what a label points at, see getIdForLabel; read-only, so no
			// device opens its keyboard for it
			rm.voidStart("input", control.getIdForLabel());
			rm.class("sizedSelectLabelTarget");
			rm.attr("type", "text");
			rm.attr("readonly", "readonly");
			rm.attr("tabindex", "-1");
			rm.attr("aria-hidden", "true");
			if (!enabled) {
				rm.attr("disabled", "disabled");
			}
			rm.voidEnd();

			rm.openStart("span", control.getId() + "-label");
			rm.class("sizedSelectLabel");
			rm.openEnd();
			rm.text(selectedItem ? selectedItem.getText() : "");
			rm.close("span");

			if (editable) {
				rm.openStart("span", control.getId() + "-arrow");
				rm.class("sizedSelectArrow");
				rm.openEnd();
				rm.close("span");
			}

			closeField(rm, control);
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(Select.prototype);
