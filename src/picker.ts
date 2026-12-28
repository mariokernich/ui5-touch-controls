import ResponsivePopover from "sap/m/ResponsivePopover";
import Title from "sap/m/Title";
import ToolbarSpacer from "sap/m/ToolbarSpacer";
import VBox from "sap/m/VBox";
import { FlexRendertype, PlacementType } from "sap/m/library";
import type Control from "sap/ui/core/Control";
import InvisibleText from "sap/ui/core/InvisibleText";
import type Item from "sap/ui/core/Item";
import { TitleLevel } from "sap/ui/core/library";
import Device from "sap/ui/Device";
import Button from "./Button";
import Toolbar from "./Toolbar";
import { fitDialogBars } from "./fitDialogBars";
import { getLabelIds, type LabelledControl } from "./labels";
import type { SizeMode } from "./library";

/*
 * The list a Select and a ComboBox open: a popover of the library's own
 * buttons, so a row is as big as the field and can be hit with a finger. On a
 * phone the popover takes the whole screen, the way sap.m does it there, and
 * brings a bar of its own - the field it belongs to is behind it.
 *
 * To a screen reader it is a listbox with an option per row, as in sap.m. The
 * arrow keys go over the rows, because that is what a screen reader expects of
 * a listbox: it hands them on and no longer reads the page with them. The rows
 * stay buttons all the same, so the Tab key, Enter, Space and a tap do what
 * they do on any button.
 */

/** the id of the list a picker has opened, for what refers to it */
export function getPickerListId(owner: Control): string {
	return `${owner.getId()}-list`;
}

/**
 * The ids of what names the list, and the field a phone picker is typed into:
 * the labels of the control, or the heading of the picker where it has none.
 */
export function getPickerLabelIds(owner: LabelledControl): string[] {
	const labels = getLabelIds(owner);

	return labels.length > 0 ? labels : [getPickerNameId()];
}

/** the id of a hidden text with the heading a picker has by itself */
function getPickerNameId(): string {
	return InvisibleText.getStaticId("ui5.touch.controls", "PICKER_TITLE");
}

/** how a popover of a picker is set up, beyond what all of them share */
export interface PickerPopoverSettings {
	/** the style class that tells the popover of one control from another */
	styleClass: string;
	/** what gets the focus when the popover opens */
	initialFocus?: Control;
	/** called once the popover is closed again */
	afterClose: () => void;
}

/**
 * Makes the popover of a picker and puts it into the hidden
 * <code>_popover</code> aggregation of its owner, which destroys it along
 * with itself.
 *
 * @param owner the control the popover belongs to
 * @param settings what sets this popover apart
 */
export function createPickerPopover(
	owner: Control,
	settings: PickerPopoverSettings,
): ResponsivePopover {
	const popover = new ResponsivePopover(owner.getId() + "-popover", {
		// a phone gets a dialog over the whole screen, like sap.m does, and that
		// one is closed by a bar of its own
		showHeader: Device.system.phone,
		showArrow: false,
		placement: PlacementType.VerticalPreferredBottom,
		initialFocus: settings.initialFocus,
		afterOpen: () => {
			fitDialogBars(popover);
		},
		afterClose: settings.afterClose,
	});

	if (!Device.system.phone) {
		// on a phone the heading in the bar is the name
		popover.addAriaLabelledBy(getPickerNameId());
	}
	popover.addStyleClass(settings.styleClass);
	owner.setAggregation("_popover", popover, true);

	return popover;
}

/**
 * Puts a new bar over a phone picker, and throws the one of the last opening
 * away - a popover keeps the header it is given until it is destroyed itself.
 *
 * The bar says what is being picked and brings the way back, both the way
 * sap.m does it: a picker that fills the screen cannot be left by tapping
 * beside it.
 *
 * @param popover the popover of the picker
 * @param title what the bar says
 * @param buttonText what the button that closes the picker says
 * @param size the size of the control the picker belongs to
 */
export function setPickerHeader(
	popover: ResponsivePopover,
	title: string,
	buttonText: string,
	size: SizeMode,
): void {
	popover.destroyCustomHeader();
	popover.setCustomHeader(
		new Toolbar({
			content: [
				new Title({ text: title, level: TitleLevel.H2 }),
				new ToolbarSpacer(),
				new Button({
					text: buttonText,
					size: size,
					press: () => {
						popover.close();
					},
				}),
			],
		}),
	);
}

/** how the rows of a picker list are made */
export interface PickerListSettings {
	/** the size of the control the list belongs to, and so of its rows */
	size: SizeMode;
	/** the item that is marked as the selected one */
	selectedItem: Item | null;
	/** what a tap on a row does */
	select: (item: Item) => void;
	/** anything a row needs besides its text, see ComboBox */
	decorate?: (button: Button, item: Item) => void;
}

/** the rows of a list, from top to bottom */
function getRows(list: VBox): Button[] {
	return list.getItems() as Button[];
}

/** the row an event comes from, null where it comes from none */
function findRow(list: VBox, event: Event): Button | null {
	return (
		getRows(list).find((row) => row.getDomRef()?.contains(event.target as Node | null)) ?? null
	);
}

/**
 * The next row that can be picked.
 *
 * @param list the list of the picker
 * @param from the row to start at, null for the end of the list the step
 *        comes from
 * @param step 1 for the way down, -1 for the way up
 * @returns the row, or null where there is none left in that direction
 */
export function getNextRow(list: VBox, from: Button | null, step: 1 | -1): Button | null {
	const rows = getRows(list);
	let index = from ? rows.indexOf(from) : step > 0 ? -1 : rows.length;

	do {
		index += step;
	} while (rows[index] && !rows[index].getEnabled());

	return rows[index] ?? null;
}

/** the row of the selected item, null where it is not in the list */
export function getSelectedRow(list: VBox): Button | null {
	return getRows(list).find((row) => row.getProperty("_selected") === true) ?? null;
}

/**
 * The row that gets the focus when the list opens: the selected one, or the
 * first one that can be picked where none is selected or it is not enabled.
 */
export function getStartRow(list: VBox): Button | null {
	const selected = getSelectedRow(list);

	return selected?.getEnabled() ? selected : getNextRow(list, null, 1);
}

/**
 * Makes the list hand a focus it is given on to a row: to the one that had it
 * last, and to the start row before that.
 *
 * A popover gives the focus out twice on the newer releases, before its
 * animation and after it. With a row as the initial focus the second time would
 * undo what the arrow keys have done in between.
 */
function addRowFocus(list: VBox): void {
	let current: Button | null = null;

	list.addEventDelegate({
		onfocusin: (event: FocusEvent) => {
			current = findRow(list, event) ?? current;
		},
	});
	list.getFocusDomRef = () => (current ?? getStartRow(list))?.getFocusDomRef() ?? null;
}

/**
 * Lets the arrow keys, Home and End move the focus once it is on a row. The
 * Tab key goes from row to row as well, as that is what it does with buttons.
 */
function addRowNavigation(list: VBox): void {
	const move = (event: Event, step: 1 | -1, fromEnd = false): void => {
		// the list would be scrolled as well
		event.preventDefault();
		getNextRow(list, fromEnd ? null : findRow(list, event), step)?.focus();
	};

	list.addEventDelegate({
		onsapdown: (event: Event) => {
			move(event, 1);
		},
		onsapup: (event: Event) => {
			move(event, -1);
		},
		onsaphome: (event: Event) => {
			move(event, 1, true);
		},
		onsapend: (event: Event) => {
			move(event, -1, true);
		},
	});
}

/**
 * The list of a picker: one of the library's buttons per item, so the rows
 * carry the size of the control. An item that is not enabled is shown, but
 * cannot be picked.
 *
 * It has the same id every time, so the one of the last opening has to be
 * destroyed before.
 *
 * @param owner the control the list belongs to
 * @param items the items to show
 * @param settings how the rows are made
 */
export function createPickerList(
	owner: LabelledControl,
	items: Item[],
	settings: PickerListSettings,
): VBox {
	const list = new VBox(getPickerListId(owner), {
		// without Bare the flex box would wrap every row in a div of its own,
		// which the styling of the list would have to work around
		renderType: FlexRendertype.Bare,
		items: items.map((item) => {
			const button = new Button({
				text: item.getText(),
				size: settings.size,
				width: "100%",
				enabled: item.getEnabled(),
				press: () => {
					settings.select(item);
				},
			});

			button.setProperty("_selected", item === settings.selectedItem);
			button.addStyleClass("sizedPickerItem");
			if (item === settings.selectedItem) {
				button.addStyleClass("sizedPickerItemSelected");
			}
			settings.decorate?.(button, item);

			return button;
		}),
	}).addStyleClass("sizedPickerList");

	// a VBox has no property for its role
	list.addEventDelegate({
		onAfterRendering: () => {
			const dom = list.getDomRef();

			dom?.setAttribute("role", "listbox");
			dom?.setAttribute("aria-labelledby", getPickerLabelIds(owner).join(" "));
		},
	});
	addRowFocus(list);
	addRowNavigation(list);

	return list;
}

/**
 * Keeps the list of a picker from getting higher than the room there is. What
 * does not fit is scrolled to.
 *
 * @param list the content of the popover
 * @param maxHeight the height in pixels
 */
export function limitHeight(list: Control, maxHeight: number): void {
	list.addEventDelegate({
		onAfterRendering: () => {
			const dom = list.getDomRef() as HTMLElement | null;

			if (dom) {
				dom.style.maxHeight = `${Math.floor(maxHeight)}px`;
				dom.style.overflowY = "auto";
			}
		},
	});
}
