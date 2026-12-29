import MessageToast from "sap/m/MessageToast";
import type { MetadataOptions } from "sap/ui/core/Element";
import Popup from "sap/ui/core/Popup";
import type RenderManager from "sap/ui/core/RenderManager";
import Button from "./Button";
import { attachTextChange, getText } from "./i18n";

/** how long a button that was activated without being held waits, in ms */
const CONFIRM_TIME = 5000;

/** the keys that hold the button like a finger does */
const HOLD_KEYS = ["Enter", " "];

/**
 * A button that has to be held down until it acts.
 *
 * On a screen that is worked at with gloves, wiped clean or leaned on, a tap
 * is quickly made by accident. For something that cannot be undone - stopping
 * a machine, deleting an order - this button takes the place of a question in
 * a dialog: it fills up while it is held, and fires <code>press</code> once it
 * is full. Letting go before that does nothing but tell the user to hold it.
 *
 * <kbd>Enter</kbd> and <kbd>Space</kbd> are held the same way. Where the
 * button is activated by an assistive technology that cannot hold it, it asks
 * to be activated a second time.
 *
 * @namespace ui5.touch.controls
 */
export default class HoldButton extends Button {
	/** runs until the button is full, or until a second activation is late */
	private timer: ReturnType<typeof setTimeout> | null = null;
	/** whether the button is filling up */
	private filling = false;
	/** the key that holds the button, if it is a key */
	private heldKey: string | null = null;
	/** whether the next activation without holding fires press */
	private armed = false;
	// Written by init, which UI5 calls from the constructor of the base class
	// - that is, before the field declarations of this class are applied.
	// Declared, it is a type and nothing else, so nothing is written over what
	// init put there.
	/** ends the callback that follows the language */
	private declare detachTextChange: () => void;

	static readonly metadata: MetadataOptions = {
		properties: {
			/**
			 * How long the button has to be held until it fires
			 * <code>press</code>, in milliseconds.
			 */
			holdTime: { type: "int", group: "Behavior", defaultValue: 1000 },
		},
	};

	constructor(idOrSettings?: string | $HoldButtonSettings);
	constructor(id?: string, settings?: $HoldButtonSettings);
	constructor(id?: string, settings?: $HoldButtonSettings) {
		super(id, settings);
	}

	// a button is drawn like any other; without a renderer of its own UI5
	// would go looking for a module named after this control
	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: HoldButton) {
			Button.renderButton(rm, control);
		},
	};

	init(): void {
		// what the button says to a screen reader is read while rendering
		this.detachTextChange = attachTextChange(() => {
			this.invalidate();
		});
	}

	exit(): void {
		super.exit();
		this.stopTimer();
		this.detachTextChange();
	}

	protected renderAttributes(rm: RenderManager): void {
		rm.class("sizedHoldButton");
		if (this.filling) {
			rm.class("sizedHoldButtonFilling");
		}
		rm.style("--sized-hold-time", `${this.getHoldTime()}ms`);
		rm.attr("aria-describedby", `${this.getId()}-hint`);
	}

	/** says to a screen reader what the eye learns by trying */
	protected renderExtras(rm: RenderManager): void {
		rm.openStart("span", `${this.getId()}-hint`);
		// it describes the button and is not part of its name, which a text
		// that is not shown is not
		rm.attr("hidden", "hidden");
		rm.openEnd();
		rm.text(getText("HOLDBUTTON_HINT"));
		rm.close("span");
	}

	onAfterRendering(): void {
		super.onAfterRendering();
		if (!this.getEnabled()) {
			this.heldKey = null;
			this.stopFilling();
		}
	}

	protected isHoldable(): boolean {
		return true;
	}

	/** Fills the button up. */
	protected onHoldStart(): void {
		this.stopTimer();
		this.armed = false;
		this.setFilling(true);
		this.timer = setTimeout(() => {
			this.timer = null;
			this.setFilling(false);
			if (this.getEnabled()) {
				this.firePress();
			}
		}, Math.max(0, this.getHoldTime()));
	}

	/**
	 * Empties the button again. Letting go never presses it: either it was
	 * full before, or it was let go of too early.
	 */
	protected onHoldEnd(released: boolean): boolean {
		const wasFilling = this.stopFilling();

		if (wasFilling && released && this.getEnabled()) {
			this.showHint("HOLDBUTTON_HINT");
		}

		return false;
	}

	/** @returns whether the button was filling up */
	private stopFilling(): boolean {
		const wasFilling = this.filling;

		if (wasFilling) {
			this.stopTimer();
			this.setFilling(false);
		}

		return wasFilling;
	}

	private stopTimer(): void {
		if (this.timer !== null) {
			clearTimeout(this.timer);
			this.timer = null;
		}
	}

	/** shows that the button is filling up, without a rendering */
	private setFilling(filling: boolean): void {
		this.filling = filling;
		this.getDomRef()?.classList.toggle("sizedHoldButtonFilling", filling);
	}

	/** Tells the user at the button what it is waiting for. */
	private showHint(key: string): void {
		MessageToast.show(getText(key), {
			of: this,
			my: Popup.Dock.CenterBottom,
			at: Popup.Dock.CenterTop,
			offset: "0 -8",
			// below the button where there is no room above it. Moved into the
			// page instead, it would lie on the button, and the next attempt
			// would hit the hint.
			collision: "fit flip",
		});
	}

	onkeydown(event: KeyboardEvent): void {
		if (!HOLD_KEYS.includes(event.key)) {
			return;
		}

		// a native button would be pressed by the key
		event.preventDefault();
		// a key that is held repeats, and a finger may be on the button
		if (this.heldKey === null && !this.filling && !event.repeat && this.getEnabled()) {
			this.heldKey = event.key;
			this.onHoldStart();
		}
	}

	onkeyup(event: KeyboardEvent): void {
		if (HOLD_KEYS.includes(event.key)) {
			// here as well: Firefox presses with Space when it comes up
			event.preventDefault();
		}
		if (event.key === this.heldKey) {
			this.heldKey = null;
			this.onHoldEnd(true);
		}
	}

	/** the key that comes up elsewhere is not heard of here */
	onfocusout(): void {
		if (this.heldKey !== null) {
			this.heldKey = null;
			this.onHoldEnd(false);
		}
	}

	/**
	 * Fingers and keys are dealt with by now, so a click without a pointer
	 * comes from an assistive technology - a voice that says the name of the
	 * button, a switch. None of them can hold it, so it has to be activated
	 * twice.
	 */
	onclick(event: MouseEvent & { originalEvent?: Event }): void {
		const source = event.originalEvent ?? event;

		if (source.type !== "click" || event.detail || !this.getEnabled()) {
			return;
		}

		this.stopTimer();
		if (this.armed) {
			this.armed = false;
			this.firePress();
			return;
		}

		this.armed = true;
		this.timer = setTimeout(() => {
			this.timer = null;
			this.armed = false;
		}, CONFIRM_TIME);
		this.showHint("HOLDBUTTON_AGAIN");
	}
}
