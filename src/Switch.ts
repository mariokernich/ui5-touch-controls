import { SwitchType } from "sap/m/library";
import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { attachTextChange, getText } from "./i18n";
import { MetadataOptions } from "sap/ui/core/Element";
import { getLabelIds } from "./labels";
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
 * A simplified variant of <code>sap.m.Switch</code> for touch devices.
 *
 * Track, handle and label scale with the library's central <code>size</code>
 * property. <code>sap.m.Switch</code> is fixed at 4rem x 2rem, which is small
 * for a thumb - here the whole control grows, and at size <code>M</code> it has
 * exactly the geometry of the original.
 *
 * Compared to <code>sap.m.Switch</code> the following simplifications apply:
 * <ul>
 * <li><code>name</code> is not supported, and there is no hidden native
 * <code>&lt;input&gt;</code>: the control carries <code>role="switch"</code>
 * and <code>aria-checked</code> itself</li>
 * <li>the handle moves without the animation of sap.m when the state is
 * changed from the outside; a tap is animated</li>
 * <li>the layout follows Horizon in every theme: the label rides in the
 * handle, and with type <code>AcceptReject</code> the icon does too, where
 * sap.m puts it into the track</li>
 * </ul>
 *
 * @namespace ui5.touch.controls
 */
export default class Switch extends Control implements ISized {
	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * Whether the switch is on.
			 */
			state: { type: "boolean", group: "Misc", defaultValue: false },
			/**
			 * Label of the on state. Empty, the switch says the "on" of the
			 * library in the language the application runs in; with type
			 * <code>AcceptReject</code> a check mark is shown instead.
			 */
			customTextOn: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Label of the off state. Empty, the switch says the "off" of the
			 * library in the language the application runs in; with type
			 * <code>AcceptReject</code> a cross is shown instead.
			 */
			customTextOff: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Type of the switch: <code>Default</code> shows the labels,
			 * <code>AcceptReject</code> a green check mark and a red cross.
			 */
			type: {
				type: "sap.m.SwitchType",
				group: "Appearance",
				defaultValue: SwitchType.Default,
			},
			/**
			 * Indicates whether the user can interact with the control.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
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
			 * Fired when the user flips the switch.
			 */
			change: {
				parameters: {
					/**
					 * The new state.
					 */
					state: { type: "boolean" },
				},
			},
		},
	};

	// Written by init, which UI5 calls from the constructor of the base class
	// - that is, before the field declarations of this class are applied.
	// Declared, it is a type and nothing else, so nothing is written over
	// what init put there.
	/** ends the callback that follows the language */
	private declare detachTextChange: () => void;

	constructor(idOrSettings?: string | $SwitchSettings);
	constructor(id?: string, settings?: $SwitchSettings);
	constructor(id?: string, settings?: $SwitchSettings) {
		super(id, settings);
	}

	/**
	 * The size of the control: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	init(): void {
		// where the application named neither state, the two of them are the
		// on and off of the library, read while the switch renders - so the
		// switch has to render again when the language changes
		this.detachTextChange = attachTextChange(() => {
			this.invalidate();
		});
	}

	exit(): void {
		this.detachTextChange();
	}

	ontap(event?: MarkableEvent): void {
		if (this.toggle()) {
			// tell an enclosing control (e.g. a list item) that the tap has
			// already been handled here
			event?.setMarked();
		}
	}

	/**
	 * SPACE would scroll the page, so the default is suppressed on key down and
	 * the switch is flipped on key up - like sap.m.Switch.
	 */
	onsapspace(event: KeyboardEvent): void {
		event.preventDefault();
	}

	onkeyup(event: KeyboardEvent): void {
		if (event.key === " " && !event.shiftKey) {
			event.preventDefault();
			this.toggle();
		}
	}

	onsapenter(): void {
		this.toggle();
	}

	/**
	 * Flips the switch if the user is allowed to, and returns whether that
	 * happened.
	 */
	private toggle(): boolean {
		if (!this.getEnabled()) {
			return false;
		}

		const state = !this.getState();

		// the handle is moved by a CSS transition, so the DOM is updated
		// instead of re-rendering the control
		this.setProperty("state", state, true);
		this.applyState();
		this.fireChange({ state });

		return true;
	}

	private applyState(): void {
		const dom = this.getDomRef();

		if (!dom) {
			return;
		}

		const state = this.getState();
		dom.classList.toggle("sizedSwitchOn", state);
		dom.classList.toggle("sizedSwitchOff", !state);
		dom.setAttribute("aria-checked", `${state}`);

		for (const [name, value] of Object.entries(this.getNaming())) {
			if (value) {
				dom.setAttribute(name, value);
			} else {
				dom.removeAttribute(name);
			}
		}
	}

	/**
	 * The attributes that name the switch, an empty one is left out: its labels
	 * first, then the text of the state it is in. That is how
	 * <code>sap.m.Switch</code> is named - by a text the application gave the
	 * state or by accept and reject, but not by the plain on and off, which
	 * <code>aria-checked</code> says already.
	 */
	private getNaming(): Record<"aria-label" | "aria-labelledby", string> {
		const labels = getLabelIds(this);
		const state = this.getState();
		let text = (state ? this.getCustomTextOn() : this.getCustomTextOff()).trim();

		if (this.getType() === SwitchType.AcceptReject) {
			text = getText(state ? "SWITCH_ACCEPT" : "SWITCH_REJECT");
		}

		// the labels would replace the text, so the switch, which carries it,
		// is named among them
		const names = labels.length > 0 && text ? [...labels, this.getId()] : labels;

		return { "aria-label": text, "aria-labelledby": names.join(" ") };
	}

	setState(state: boolean): this {
		this.setProperty("state", state, true);
		this.applyState();

		return this;
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: Switch) {
			const enabled = control.getEnabled();
			const state = control.getState();
			const acceptReject = control.getType() === SwitchType.AcceptReject;

			rm.openStart("div", control);
			rm.class("sizedSwitch");
			rm.class(sizeClass(control.getSize()));
			rm.class(state ? "sizedSwitchOn" : "sizedSwitchOff");
			if (acceptReject) {
				rm.class("sizedSwitchAcceptReject");
			}
			if (!enabled) {
				rm.class("sizedSwitchDisabled");
			}

			rm.attr("role", "switch");
			rm.attr("aria-checked", `${state}`);
			for (const [name, value] of Object.entries(control.getNaming())) {
				if (value) {
					rm.attr(name, value);
				}
			}
			if (!enabled) {
				rm.attr("aria-disabled", "true");
			}
			// not -1 for a disabled one, with which a tap would put the focus on it
			if (enabled) {
				rm.attr("tabindex", "0");
			}
			rm.openEnd();

			// the label rides in the handle, as in Horizon. Both states are
			// rendered and only one of them is shown, so the handle keeps its
			// width while it travels
			rm.openStart("span", control.getId() + "-handle");
			rm.class("sizedSwitchHandle");
			rm.openEnd();

			rm.openStart("span", control.getId() + "-on");
			rm.class("sizedSwitchLabel");
			rm.class("sizedSwitchLabelOn");
			rm.openEnd();
			if (!acceptReject) {
				rm.text(control.getCustomTextOn() || getText("SWITCH_ON"));
			}
			rm.close("span");

			rm.openStart("span", control.getId() + "-off");
			rm.class("sizedSwitchLabel");
			rm.class("sizedSwitchLabelOff");
			rm.openEnd();
			if (!acceptReject) {
				rm.text(control.getCustomTextOff() || getText("SWITCH_OFF"));
			}
			rm.close("span");

			rm.close("span");

			rm.close("div");
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(Switch.prototype);
