import Popover from "sap/m/Popover";
import type ResponsivePopover from "sap/m/ResponsivePopover";
import { PlacementType } from "sap/m/library";
import type Control from "sap/ui/core/Control";
import type { NativeField } from "./caret";
import { setCaret } from "./caret";
import { centerKeyboardPopover } from "./centerKeyboardPopover";
import type KeyboardBase from "./KeyboardBase";

/**
 * What a field has to offer to carry a keyboard.
 *
 * The field declares a <code>keyboard</code> aggregation that is forwarded to
 * the <code>content</code> of the popover this class makes, and a hidden
 * <code>_keyboardPopover</code> aggregation the popover is kept in.
 */
export interface KeyboardField extends Control {
	getKeyboard(): KeyboardBase | null;
	getShowKeyboard(): boolean;
	getEnabled(): boolean;
	getEditable(): boolean;
	getMaxLength?(): number;
}

/**
 * The event UI5 hands to the event handlers, narrowed to what is used here. The
 * framework adds a mark to it, which tells the controls around the field - a
 * dialog, say - that the event has already been handled.
 */
export interface MarkableEvent extends Event {
	isMarked(): boolean;
	setMarked(): void;
}

/** how a keyboard and its field work together */
export interface KeyboardHandlers {
	/**
	 * The native field that is typed into. What a key writes there is reported
	 * by an <code>input</code> event, so the field needs no word about it.
	 */
	getInput(): NativeField | null;
	/** the Enter key of the keyboard was pressed */
	enter(keyboard: KeyboardBase): void;
	/** whether the field can be typed into on this device, it can without */
	isUsable?(): boolean;
}

/** the popup behind a popover, which decides what closes it */
type PopupOwner = Control & {
	oPopup?: { setExtraContent(ids: string[]): void };
};

/** the space kept between what a field opens and what is around it */
const ROOM_MARGIN = 16;
/** what a list is given at least, however little room there is */
const ROOM_MIN = 96;

/**
 * The popover a field shows its on-screen keyboard in, and everything that
 * goes with it: opening it below the field, keeping the focus in the field
 * while a key is pressed, and connecting the keys to the field.
 *
 * The field stays in charge of when this happens - it opens the keyboard when
 * it gets the focus and closes it when the focus leaves - and of what a key
 * means to it.
 *
 * @private
 */
export default class FieldKeyboard {
	/** the field the keyboard types into */
	private readonly field: KeyboardField;

	/** what the field does with the keys */
	private readonly handlers: KeyboardHandlers;

	/** the keyboards whose events are already connected to the field */
	private readonly wired = new WeakSet<KeyboardBase>();

	/**
	 * Whether the popover is being closed because the focus left the field,
	 * see closeForFocusLoss.
	 */
	private closingForFocusLoss = false;

	/** whether the field gets the focus without the keyboard, see focusQuietly */
	private isQuiet = false;

	/**
	 * Whether the native field is being pressed right now. The focus it gets
	 * from that comes before the browser places the caret, see handleFocusIn.
	 */
	private isPressed = false;

	/** whether a finger or a mouse has said where the caret goes */
	private isCaretPlaced = false;

	constructor(field: KeyboardField, handlers: KeyboardHandlers) {
		this.field = field;
		this.handlers = handlers;
		field.addEventDelegate(
			{
				onmousedown: (event: Event) => {
					if (event.target !== this.handlers.getInput()) {
						return;
					}
					this.isPressed = true;
					this.isCaretPlaced = true;
					// the browser does the rest of its work at once, so this
					// comes after the focus and the caret
					setTimeout(() => {
						this.isPressed = false;
					}, 0);
				},
				// The focus is in the field, so the popover does not get the key.
				// It looks out for it on the newer releases only, and there a
				// dialog around the field closed along with it.
				onsapescape: (event: MarkableEvent) => {
					// a list the field has open comes first
					if (event.isMarked() || !this.isOpen()) {
						return;
					}
					event.setMarked();
					event.preventDefault();
					this.close();
				},
			},
			this,
		);
	}

	/**
	 * The popover carrying the keyboard, made on first use.
	 *
	 * This is where the <code>keyboard</code> aggregation of the field is
	 * forwarded to, so it is also asked for while the settings of the
	 * constructor of the field are applied.
	 */
	getPopover(): Popover {
		let popover = this.field.getAggregation("_keyboardPopover") as Popover | null;

		if (!popover) {
			popover = new Popover(this.field.getId() + "-keyboardPopover", {
				showHeader: false,
				showArrow: false,
				placement: PlacementType.VerticalPreferredBottom,
				// the field keeps the focus while the keyboard is open, so the
				// popover must not pull it onto one of the keys
				initialFocus: this.field,
				afterOpen: () => {
					this.getDomRef()?.addEventListener("mousedown", this.keepFocus);
					// a docked keyboard is placed by the stylesheet, so it is
					// left alone here
					if (!this.field.getKeyboard()?.getDocked()) {
						centerKeyboardPopover(this.getAnchor(), this.getPopover());
					}
				},
				beforeClose: () => {
					this.getDomRef()?.removeEventListener("mousedown", this.keepFocus);
				},
			});
			popover.addStyleClass("sizedKeyboardPopover");
			this.field.setAggregation("_keyboardPopover", popover, true);
		}

		return popover;
	}

	/**
	 * Whether the node is part of the popover - the focus moving there, by
	 * tabbing onto a key, is not the focus leaving the field.
	 */
	private contains(node: Node | null): boolean {
		return Boolean(node && this.getDomRef()?.contains(node));
	}

	/**
	 * Whether there is a keyboard to show and the field is in a state in which
	 * the user can type at all.
	 */
	canShow(): boolean {
		return (
			this.field.getShowKeyboard() &&
			this.field.getEnabled() &&
			this.field.getEditable() &&
			(this.handlers.isUsable?.() ?? true) &&
			this.field.getKeyboard() !== null
		);
	}

	/**
	 * Opens the keyboard when the field gets the focus.
	 *
	 * The caret goes to the end of the text, where the next key belongs:
	 * without a finger that says otherwise the browser leaves it in front.
	 *
	 * A finger, or a mouse, puts it where it taps, but only after the focus.
	 * On a phone and a tablet the popover takes the focus for a moment when it
	 * opens, and the caret would never get there. So the keyboard waits.
	 */
	handleFocusIn(): void {
		if (this.isQuiet || !this.canShow()) {
			return;
		}

		const input = this.handlers.getInput();

		if (this.isPressed) {
			setTimeout(() => {
				if (input && input === document.activeElement) {
					this.open();
				}
			}, 0);
			return;
		}

		if (
			!this.isCaretPlaced &&
			input?.selectionStart === 0 &&
			input.selectionEnd === 0
		) {
			setCaret(input, input.value.length);
		}
		this.open();
	}

	/**
	 * Opens the keyboard below the field, if there is one to show.
	 */
	open(): void {
		if (this.isQuiet || !this.canShow()) {
			return;
		}

		const keyboard = this.field.getKeyboard() as KeyboardBase;

		const popover = this.getPopover();

		if (popover.isOpen()) {
			return;
		}

		this.wire(keyboard);
		// the keyboard types into the field, so it starts from its value and
		// respects its limit
		keyboard.setValue(this.handlers.getInput()?.value ?? "");
		if (this.field.getMaxLength) {
			keyboard.setMaxLength(this.field.getMaxLength());
		}
		// a docked keyboard belongs at the bottom edge of the screen rather
		// than at the field, and the popover is the element UI5 places - so it
		// is the one that carries the docking. Asked every time, because the
		// property can change between two openings.
		popover.toggleStyleClass("sizedKeyboardPopoverDocked", keyboard.getDocked());

		const anchor = this.getAnchor();

		if (anchor) {
			popover.openBy(anchor);
		}
	}

	/**
	 * What the keyboard is placed at: the whole field with the text of its
	 * value state, which says what is wrong while the user types. A field that
	 * is part of a step input takes the text of that one along.
	 */
	private getAnchor(): HTMLElement | null {
		const dom = this.field.getDomRef() as HTMLElement | null;

		return dom?.closest<HTMLElement>(".touchStepInput") ?? dom;
	}

	/** Closes a keyboard the field must not show any more. */
	update(): void {
		if (!this.canShow()) {
			this.close();
		}
	}

	/** Puts the focus into the field without bringing up the keyboard. */
	focusQuietly(focus: () => void): void {
		this.isQuiet = true;
		try {
			focus();
		} finally {
			this.isQuiet = false;
		}
	}

	/**
	 * Where there is room for a list while the keyboard is on the screen: on
	 * the side of the field that is freer, up to the keyboard or the edge.
	 *
	 * @param frame the field the list belongs to
	 * @returns the side and the height, null while no keyboard is in the way
	 */
	getFreeRoom(
		frame: Element,
	): { placement: PlacementType.Top | PlacementType.Bottom; height: number } | null {
		const keyboard = this.isOpen() ? this.getDomRef()?.getBoundingClientRect() : null;

		if (!keyboard) {
			return null;
		}

		const field = frame.getBoundingClientRect();
		const isBelow = keyboard.bottom > field.bottom;
		const above = field.top - (isBelow ? 0 : keyboard.bottom);
		const below = (isBelow ? keyboard.top : window.innerHeight) - field.bottom;

		return {
			placement: above >= below ? PlacementType.Top : PlacementType.Bottom,
			height: Math.max(ROOM_MIN, Math.max(above, below) - ROOM_MARGIN),
		};
	}

	/**
	 * Lets a list stay open along with the keyboard. A popover closes when
	 * something outside of it is tapped, which a key is to the list and a row
	 * of the list is to the keyboard.
	 */
	stayOpenWith(list: ResponsivePopover): void {
		if (!this.isOpen()) {
			return;
		}

		const keyboard = this.getPopover();
		// a responsive popover is a popover or a dialog inside
		const inner = list.getAggregation("_popup") as Control | null;

		if (inner) {
			(inner as PopupOwner).oPopup?.setExtraContent([keyboard.getId()]);
			(keyboard as PopupOwner).oPopup?.setExtraContent([inner.getId()]);
		}
	}

	/** whether the keyboard is on the screen */
	isOpen(): boolean {
		return (
			(this.field.getAggregation("_keyboardPopover") as Popover | null)?.isOpen() ??
			false
		);
	}

	close(): void {
		const popover = this.field.getAggregation("_keyboardPopover") as Popover | null;

		if (popover?.isOpen()) {
			popover.close();
		}
	}

	/**
	 * Closes the keyboard because the focus has left the field, and what else
	 * the field has opened along with it.
	 *
	 * A popover that is closed puts the focus back where it was when it
	 * opened, which is the field. Here that would pull the focus back from
	 * wherever the user has just put it - another field, a button - and bring
	 * the keyboard up again with it. So the field is asked to decline the
	 * focus while the popover closes, see isClosingForFocusLoss.
	 *
	 * @param list a list that is open besides the keyboard
	 */
	closeForFocusLoss(list?: ResponsivePopover | null): void {
		this.closingForFocusLoss = true;

		try {
			this.close();
			list?.close();
		} finally {
			this.closingForFocusLoss = false;
		}
	}

	/**
	 * Closes the keyboard when the focus leaves the field.
	 *
	 * @param event the focus event
	 * @param list a list that is open besides the keyboard. It closes along
	 *   with it when the focus is somewhere else already; as long as it is
	 *   nowhere, it may still be on its way to a row of the list.
	 * @returns whether it did - the focus can move onto one of the keys, by
	 *   tabbing there, and that is not leaving the field
	 */
	handleFocusOut(event: FocusEvent, list?: ResponsivePopover | null): boolean {
		const target = event.relatedTarget as Node | null;

		if (this.contains(target)) {
			return false;
		}

		this.isCaretPlaced = false;
		this.closeForFocusLoss(target ? list : null);

		return true;
	}

	/**
	 * Whether the popover is closing because the focus left the field - the
	 * field does not take the focus back then, see closeForFocusLoss.
	 */
	isClosingForFocusLoss(): boolean {
		return this.closingForFocusLoss;
	}

	private getDomRef(): HTMLElement | null {
		const popover = this.field.getAggregation("_keyboardPopover") as Popover | null;

		return (popover?.getDomRef() as HTMLElement | null) ?? null;
	}

	/**
	 * Pressing a key must not take the focus away from the field - otherwise
	 * the popover would close on the very first key.
	 */
	private readonly keepFocus = (event: MouseEvent): void => {
		event.preventDefault();
	};

	/**
	 * Connects a keyboard to the field. Every keyboard is only connected once,
	 * however often the popover is opened.
	 */
	private wire(keyboard: KeyboardBase): void {
		if (this.wired.has(keyboard)) {
			return;
		}
		this.wired.add(keyboard);

		// a keyboard that was taken out of the field again types for itself
		keyboard.typeInto(() =>
			this.field.getKeyboard() === keyboard ? this.handlers.getInput() : null,
		);
		keyboard.attachEnter(() => {
			if (this.field.getKeyboard() === keyboard) {
				this.handlers.enter(keyboard);
			}
		});
	}
}
