import { ButtonType } from "sap/m/library";
import { MetadataOptions } from "sap/ui/core/Element";
import IconPool from "sap/ui/core/IconPool";
import RenderManager from "sap/ui/core/RenderManager";
import Parameters from "sap/ui/core/theming/Parameters";
import Image from "sap/m/Image";
import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import { renderLabels } from "./labels";
import { ISized, SizeMode, sizeClass } from "./library";
import { getEffectiveSize } from "./size";

/** a control that shows an image or an icon font glyph - an Icon or an Image */
type IconControl = Control & { getSrc(): string };

/** what a button does for as long as it is held down, see repeatOnHold */
export interface HoldAction {
	/** called again and again, faster the longer the button is held */
	step(): void;
	/** called once when the button is let go of */
	end?(): void;
}

/** The word UI5 has for an icon, in the language of the user, or its name. */
function iconText(uri: string): string {
	const info = uri ? IconPool.getIconInfo(uri) : undefined;

	return info && "name" in info ? info.text || info.name : "";
}

/** how long a button is held before it repeats, in milliseconds */
const HOLD_DELAY = 500;
/** the time between the first two repetitions */
const HOLD_INTERVAL = 150;
/** the time between two repetitions, once it does not get any faster */
const HOLD_INTERVAL_MIN = 40;
/** what the time between two repetitions shrinks by, from one to the next */
const HOLD_ACCELERATION = 0.9;

/**
 * A button for touch devices, and the one every other control of this library
 * is built from.
 *
 * Its height, font and icon follow the library's central <code>size</code>
 * property. It fires <code>press</code> the moment the finger comes off the
 * screen, for every pointer on its own - so two thumbs typing on a keyboard of
 * these buttons lose no key - and it can be pressed with <kbd>Enter</kbd> and
 * <kbd>Space</kbd> like any native button.
 *
 * @namespace ui5.touch.controls
 */
export default class Button extends Control implements ISized {
	/**
	 * The DOM element the pointer listeners are attached to. The element is
	 * patched and kept across renderings, so the listeners only move when the
	 * element itself was replaced.
	 */
	private listenedDom: HTMLElement | null = null;

	/**
	 * The pointers that went down on this button and have not come up yet. A
	 * release only presses the button if it belongs to one of them - a pointer
	 * that went down elsewhere and was released over the button did not press
	 * it.
	 */
	private readonly downPointers = new Set<number>();

	/** what the button does while it is held, null for one that only presses */
	private holdAction: HoldAction | null = null;
	/** runs until the next repetition */
	private holdTimer: ReturnType<typeof setTimeout> | null = null;
	/** whether the button has repeated since it went down */
	private holding = false;

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * The text of the button.
			 */
			text: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * The type of the button, as in <code>sap.m.Button</code>.
			 */
			type: {
				type: "sap.m.ButtonType",
				group: "Appearance",
				defaultValue: ButtonType.Default,
			},
			/**
			 * Indicates whether the user can press the button.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * The icon of the button: an icon font URI such as
			 * <code>sap-icon://add</code>, or the URL of an image.
			 */
			icon: { type: "sap.ui.core.URI", group: "Appearance", defaultValue: "" },
			/**
			 * Whether the icon stands before the text or after it.
			 */
			iconFirst: { type: "boolean", group: "Appearance", defaultValue: true },
			/**
			 * Has no effect: the padding of the button follows its
			 * <code>size</code>.
			 *
			 * @deprecated As of version 1.4.0 - the padding comes from the size
			 * ladder of the stylesheet and cannot be set per button.
			 */
			sidePadding: {
				type: "sap.ui.core.CSSSize",
				group: "Appearance",
				defaultValue: "20px",
				deprecated: true,
			},
			/**
			 * Width of the button. Without it the button is as wide as its
			 * content.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Appearance",
				defaultValue: null,
			},
			/**
			 * Touch size of the button.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
			/**
			 * Whether the button is pressed in, for a button that is one of a
			 * choice. <code>null</code> is a button that only fires - which
			 * the type <code>boolean</code> would turn into
			 * <code>false</code>.
			 */
			_pressed: {
				type: "any",
				defaultValue: null,
				visibility: "hidden",
			},
			/**
			 * Whether the button is the selected one, for a button that is a
			 * row in the list of a Select or a ComboBox: a screen reader is told
			 * of an option then. <code>null</code> is a button that is no row.
			 */
			_selected: {
				type: "any",
				defaultValue: null,
				visibility: "hidden",
			},
			/**
			 * What a screen reader says in place of what the button shows, for
			 * a sign that has no word of its own.
			 */
			_name: { type: "string", defaultValue: "", visibility: "hidden" },
		},
		aggregations: {
			/**
			 * The control that draws the icon. It is made once per icon and
			 * kept here, so it is destroyed together with the button.
			 */
			_icon: {
				type: "sap.ui.core.Control",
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
			 * Fired when the user clicks or taps on the control, or presses it
			 * with <kbd>Enter</kbd> or <kbd>Space</kbd>.
			 */
			press: {},
		},
	};

	constructor(idOrSettings?: string | $ButtonSettings);
	constructor(id?: string, settings?: $ButtonSettings);
	constructor(id?: string, settings?: $ButtonSettings) {
		super(id, settings);
	}

	/**
	 * The size of the button: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	/**
	 * What a kind of button adds to its element: a style class, an attribute.
	 * The element is open while this is called.
	 */
	protected renderAttributes(rm: RenderManager): void {
		void rm;
	}

	/**
	 * What a kind of button puts into its element besides the icon and the
	 * text.
	 */
	protected renderExtras(rm: RenderManager): void {
		void rm;
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: Button) {
			Button.renderButton(rm, control);
		},
	};

	/**
	 * Draws a button. It is a method of its own because a kind of button draws
	 * the same way, and UI5 does not hand the renderer of a control down to
	 * the controls that extend it.
	 *
	 * @param rm the render manager
	 * @param control the button to draw
	 */
	public static renderButton(rm: RenderManager, control: Button): void {
		const id = control.getId();
		const text = control.getText();
		const enabled = control.getEnabled();
		const icon = control.getAggregation("_icon") as Control | null;
		const tooltip = control.getTooltip_AsString();
		const pressed = control.getProperty("_pressed") as boolean | null;
		const selected = control.getProperty("_selected") as boolean | null;

		rm.openStart("button", control);
		// not a submit button, should the button end up inside a form
		rm.attr("type", "button");
		rm.class("sizedButton");
		rm.class(`sizedButton${control.getType()}`);
		rm.class(sizeClass(control.getSize()));
		// a button that is rendered while it is down stays down
		if (control.downPointers.size > 0) {
			rm.class("sizedButtonActive");
		}
		if (control.isHoldable()) {
			rm.class("sizedButtonHoldable");
		}
		control.renderAttributes(rm);

		// No sap.m class for the disabled look: in a bar sap.m gives a
		// disabled button a text color of its own (".sapMIBar-CTX
		// .sapMBtnDisabled" in sap_fiori_3), which would replace the color
		// of the button type. The look comes from Button.less instead.
		if (!enabled) {
			rm.attr("disabled", "disabled");
		}
		if (control.getWidth()) {
			rm.style("width", control.getWidth());
		}
		if (tooltip) {
			rm.attr("title", tooltip);
		}
		// a button that shows nothing but an icon is named by its tooltip, or
		// by what the icon stands for - it would have no name at all
		const name =
			(control.getProperty("_name") as string) ||
			(text ? "" : tooltip || iconText(control.getIcon()));
		if (name) {
			rm.attr("aria-label", name);
		}
		if (pressed !== null) {
			rm.attr("aria-pressed", `${pressed}`);
		}
		if (selected !== null) {
			rm.attr("role", "option");
			rm.attr("aria-selected", `${selected}`);
		}
		// a label takes the place of a tooltip, which then describes the
		// button, and comes before a text - both as in sap.m
		renderLabels(rm, control, text ? `${id}-content` : undefined);
		rm.openEnd();

		rm.openStart("span", id + "-inner");
		if (enabled) {
			rm.class("sapMFocusable");
		}
		rm.class("sizedButtonInner");
		rm.openEnd();

		/** the icon, on the side of the text it was asked for */
		const renderIcon = (side: "Left" | "Right") => {
			rm.openStart("span", id + "-img");
			rm.class("sizedButtonIcon");
			if (text) {
				rm.class(`sizedButtonIcon${side}`);
			}
			rm.openEnd();
			rm.renderControl(icon as Control);
			rm.close("span");
		};

		if (icon && control.getIconFirst()) {
			renderIcon("Left");
		}

		rm.openStart("span", id + "-content");
		rm.class("sizedButtonContent");
		rm.openEnd();
		rm.text(text);
		rm.close("span");

		if (icon && !control.getIconFirst()) {
			renderIcon("Right");
		}

		rm.close("span");
		control.renderExtras(rm);
		rm.close("button");
	}

	/**
	 * The background color of a button type in the current theme.
	 *
	 * @deprecated As of version 1.4.0 - the colors of a button come from its
	 * stylesheet, and this reads the theme parameter synchronously.
	 */
	getButtonColor(type: ButtonType) {
		// ui5lint-disable-next-line no-deprecated-api -- as deprecated as this method, and stays as long
		return Parameters.get(`sapButton_${type}_Background`) as string;
	}

	onBeforeRendering(): void {
		this.updateIconControl();
	}

	/**
	 * Brings the control that draws the icon in line with the icon property.
	 * It is only made anew when the icon changes, not on every rendering.
	 */
	private updateIconControl(): void {
		const src = this.getIcon();
		const current = this.getAggregation("_icon") as IconControl | null;

		if (current && current.getSrc() === src) {
			return;
		}

		this.destroyAggregation("_icon", true);

		if (!src) {
			return;
		}

		// an icon font URI becomes a sap.ui.core.Icon, anything else an Image.
		// The typings only know the src of the settings; the id is taken over
		// as well, the way sap.m.Button hands one in.
		const created = IconPool.createControlByURI(
			{ id: `${this.getId()}-icon`, src: src } as { src: string },
			Image,
		) as Control | undefined;

		if (created) {
			this.setAggregation("_icon", created, true);
		}
	}

	onAfterRendering(): void {
		const dom = this.getDomRef() as HTMLElement | null;

		if (!this.getEnabled()) {
			// a button that is disabled while it is down - the value has
			// reached its limit - hears nothing of the finger that comes up
			this.releasePointers();
		}

		if (dom === this.listenedDom) {
			return;
		}

		this.detachPointerListeners();

		if (dom) {
			// Pointer events unify mouse, touch and pen input and come once per
			// finger, which is what a keyboard of these buttons needs: a second
			// thumb that comes down before the first one is up still types
			dom.addEventListener("pointerdown", this.onPointerDown);
			dom.addEventListener("pointerup", this.onPointerUp);
			dom.addEventListener("pointerleave", this.onPointerCancel);
			dom.addEventListener("pointercancel", this.onPointerCancel);
			dom.addEventListener("contextmenu", this.onContextMenu);
			this.listenedDom = dom;
		}
	}

	exit(): void {
		// nobody is there any more to be told that the button was let go of
		this.holdAction = null;
		this.detachPointerListeners();
	}

	private detachPointerListeners(): void {
		const dom = this.listenedDom;

		if (dom) {
			dom.removeEventListener("pointerdown", this.onPointerDown);
			dom.removeEventListener("pointerup", this.onPointerUp);
			dom.removeEventListener("pointerleave", this.onPointerCancel);
			dom.removeEventListener("pointercancel", this.onPointerCancel);
			dom.removeEventListener("contextmenu", this.onContextMenu);
		}
		this.releasePointers();
		this.listenedDom = null;
	}

	/** lets go of the button, whatever is still on it */
	private releasePointers(): void {
		if (this.downPointers.size === 0) {
			return;
		}

		this.downPointers.clear();
		this.listenedDom?.classList.remove("sizedButtonActive");
		this.onHoldEnd(false);
	}

	private readonly onPointerDown = (event: PointerEvent): void => {
		// the secondary mouse buttons open menus, they do not press
		if (!this.getEnabled() || (event.pointerType === "mouse" && event.button !== 0)) {
			return;
		}

		// A finger stays bound to what it came down on, so a button would not
		// hear that it slides off. One that is held has to: that is how a
		// person who has changed their mind lets go of it.
		const target = event.target as HTMLElement;
		if (this.isHoldable() && target.hasPointerCapture(event.pointerId)) {
			target.releasePointerCapture(event.pointerId);
		}

		this.downPointers.add(event.pointerId);
		this.listenedDom?.classList.add("sizedButtonActive");

		if (this.downPointers.size === 1) {
			this.onHoldStart();
		}
	};

	private readonly onPointerUp = (event: PointerEvent): void => {
		if (!this.downPointers.delete(event.pointerId)) {
			return;
		}

		let presses = true;

		if (this.downPointers.size === 0) {
			this.listenedDom?.classList.remove("sizedButtonActive");
			presses = this.onHoldEnd(true);
		}
		if (presses && this.getEnabled()) {
			this.firePress();
		}
	};

	private readonly onPointerCancel = (event: PointerEvent): void => {
		if (this.downPointers.delete(event.pointerId) && this.downPointers.size === 0) {
			this.listenedDom?.classList.remove("sizedButtonActive");
			this.onHoldEnd(false);
		}
	};

	/**
	 * A finger that rests on the screen asks for a context menu on some
	 * devices. On a button that is meant to be held it does not get one.
	 */
	private readonly onContextMenu = (event: Event): void => {
		if (this.isHoldable() && this.downPointers.size > 0) {
			event.preventDefault();
		}
	};

	/**
	 * Makes the button repeat while it is held down: after a moment
	 * <code>step</code> is called again and again, faster the longer it is
	 * held. A short tap still fires <code>press</code>, a button that has
	 * repeated does not.
	 *
	 * For the controls of this library that are built from buttons.
	 *
	 * @private
	 * @param action what happens, null for a button that only presses
	 */
	repeatOnHold(action: HoldAction | null): this {
		this.holdAction = action;

		return this;
	}

	/** whether something happens while the button is held down */
	protected isHoldable(): boolean {
		return this.holdAction !== null;
	}

	/** Called when the button goes down. */
	protected onHoldStart(): void {
		if (!this.holdAction) {
			return;
		}

		let interval = HOLD_INTERVAL;
		const repeat = (): void => {
			if (!this.getEnabled()) {
				return;
			}

			this.holding = true;
			this.holdAction?.step();
			this.holdTimer = setTimeout(repeat, interval);
			interval = Math.max(HOLD_INTERVAL_MIN, interval * HOLD_ACCELERATION);
		};

		this.holdTimer = setTimeout(repeat, HOLD_DELAY);
	}

	/**
	 * Called when nothing is on the button any more.
	 *
	 * @param released whether the button was let go of, rather than left
	 * @returns whether the button is pressed by that
	 */
	protected onHoldEnd(released: boolean): boolean {
		void released;

		if (this.holdTimer !== null) {
			clearTimeout(this.holdTimer);
			this.holdTimer = null;
		}
		if (!this.holding) {
			return true;
		}

		this.holding = false;
		this.holdAction?.end?.();

		return false;
	}

	/**
	 * A native button turns <kbd>Enter</kbd> and <kbd>Space</kbd> into a
	 * click of its own, with the timing a user of a keyboard expects - so the
	 * keyboard is served from here. Such a click has no pointer behind it and
	 * says so with a <code>detail</code> of 0; a click that follows a pointer
	 * has already pressed the button on the way up.
	 *
	 * On a device with a touch screen UI5 calls this for every
	 * <code>touchend</code> as well, before the click of the browser: with the
	 * event of the touch, whose <code>detail</code> is always 0. That is no
	 * key either, so only what was a click to begin with is looked at.
	 */
	onclick(event: MouseEvent & { originalEvent?: Event }): void {
		const source = event.originalEvent ?? event;

		if (source.type === "click" && !event.detail && this.getEnabled()) {
			this.firePress();
		}
	}
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(Button.prototype);
