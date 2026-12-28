import Control from "sap/ui/core/Control";
import EnabledPropagator from "sap/ui/core/EnabledPropagator";
import RenderManager from "sap/ui/core/RenderManager";
import { attachTextChange, getText } from "./i18n";
import ResizeHandler from "sap/ui/core/ResizeHandler";
import { MetadataOptions } from "sap/ui/core/Element";
import { ValueState } from "sap/ui/core/library";
import Button from "./Button";
import { getShownValueState, renderDescription, renderStateText } from "./field";
import { renderLabels } from "./labels";
import { ISized, SizeMode, sizeClass } from "./library";
import { getEffectiveSize } from "./size";

/** what draws the stroke that is being made */
interface ActivePointer {
	id: number;
	type: string;
}

/**
 * A field to sign in with a finger or a stylus.
 *
 * There is no <code>sap.m</code> equivalent. Handing over goods, confirming a
 * repair or acknowledging a safety briefing all end with a signature, and on a
 * tablet the natural place for it is the screen. The control draws on a canvas
 * and hands the result over as a PNG data URL in <code>value</code>, so it can
 * be bound to a model and sent to the backend like any other value.
 *
 * The stroke width, the placeholder and the buttons follow the library's
 * central <code>size</code> property, so the pad matches the rest of the form.
 *
 * One finger draws at a time, a second one on the pad is left out. Whoever
 * signs with a pen can rest the hand on the pad: from the first stroke of a
 * pen on, fingers draw nothing until the pad is empty again.
 *
 * @namespace ui5.touch.controls
 */
export default class SignaturePad extends Control implements ISized {
	/** the signature as it is drawn, so a resize can restore it */
	private strokes: { x: number; y: number }[][] = [];
	private currentStroke: { x: number; y: number }[] | null = null;
	/** the finger or pen the current stroke belongs to */
	private activePointer: ActivePointer | null = null;
	/** whether a pen has drawn on the pad, fingers are a resting hand then */
	private signedWithPen = false;
	private resizeRegistration: string | null = null;
	// These two are written by init, which UI5 calls from the constructor of
	// the base class - that is, before the field declarations of this class
	// are applied. Declared, they are types and nothing else, so nothing is
	// written over what init put there.
	/** the hint of the library, as it was last written into the property */
	private declare libraryPlaceholder: string;
	/** ends the callback that follows the language */
	private declare detachTextChange: () => void;
	private pointerListeners: {
		down: (event: PointerEvent) => void;
		move: (event: PointerEvent) => void;
		up: (event: PointerEvent) => void;
		cancel: (event: PointerEvent) => void;
	} | null = null;

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * The signature as a PNG data URL, empty while nothing is drawn.
			 * Setting it from outside is only meaningful to clear the pad -
			 * pass an empty string.
			 */
			value: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Hint shown on the baseline while the pad is empty.
			 *
			 * A pad is built with the hint of the library, in the language the
			 * application runs in. An empty string leaves the baseline bare.
			 */
			placeholder: {
				type: "string",
				group: "Misc",
				defaultValue: "",
			},
			/**
			 * Height of the pad.
			 */
			height: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: "10rem",
			},
			/**
			 * Width of the pad.
			 */
			width: {
				type: "sap.ui.core.CSSSize",
				group: "Dimension",
				defaultValue: "100%",
			},
			/**
			 * Shows the button that clears the pad.
			 */
			showClearButton: {
				type: "boolean",
				group: "Appearance",
				defaultValue: true,
			},
			/**
			 * Shows the button that takes back the last stroke.
			 */
			showUndoButton: {
				type: "boolean",
				group: "Appearance",
				defaultValue: false,
			},
			/**
			 * Indicates whether the user can sign.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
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
			 * The text below the pad that explains the
			 * <code>valueState</code>, e.g. that the signature is missing.
			 */
			valueStateText: { type: "string", group: "Misc", defaultValue: "" },
			/**
			 * Touch size: it scales the stroke, the placeholder and the
			 * buttons.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
		},
		aggregations: {
			/**
			 * The button that clears the pad.
			 */
			_clearButton: {
				type: "ui5.touch.controls.Button",
				multiple: false,
				visibility: "hidden",
			},
			/**
			 * The button that takes back the last stroke.
			 */
			_undoButton: {
				type: "ui5.touch.controls.Button",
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
			 * Fired when a stroke is finished or taken back, and when the pad
			 * is cleared.
			 */
			change: {
				parameters: {
					/**
					 * The signature as a PNG data URL, empty when nothing is
					 * left on the pad.
					 */
					value: { type: "string" },
					/**
					 * Whether anything is drawn on the pad.
					 */
					signed: { type: "boolean" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $SignaturePadSettings);
	constructor(id?: string, settings?: $SignaturePadSettings);
	constructor(id?: string, settings?: $SignaturePadSettings) {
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
	 * Puts the hint of the library on the pad.
	 *
	 * It is written into the property rather than filled in while rendering,
	 * so that an application can still take it away: init runs before the
	 * settings of the constructor are applied, so a placeholder that was
	 * given - an empty one included - is what stays.
	 *
	 * Because it sits in the property, a language change has to write it
	 * again, and only where the property still reads what the library last
	 * put there.
	 */
	init(): void {
		this.libraryPlaceholder = getText("SIGNATUREPAD_PLACEHOLDER");
		this.setProperty("placeholder", this.libraryPlaceholder, true);
		this.detachTextChange = attachTextChange(() => {
			// the tooltips of the buttons are read while rendering
			this.invalidate();
			// only the hint of the library follows the language. Where the
			// placeholder reads anything else, the application wrote it, and
			// what it should say is not for the library to decide.
			if (this.getPlaceholder() !== this.libraryPlaceholder) {
				return;
			}
			this.libraryPlaceholder = getText("SIGNATUREPAD_PLACEHOLDER");
			this.setProperty("placeholder", this.libraryPlaceholder);
		});
	}

	/**
	 * Whether anything is drawn on the pad.
	 */
	isSigned(): boolean {
		return this.strokes.length > 0;
	}

	/**
	 * Empties the pad and fires <code>change</code>.
	 */
	clear(): this {
		this.strokes = [];
		this.endStroke();
		this.showStrokes();
		this.reportChange();

		return this;
	}

	/**
	 * Takes back the last stroke and fires <code>change</code>. On an empty
	 * pad it does nothing.
	 */
	undo(): this {
		if (this.strokes.length === 0) {
			return this;
		}

		// a stroke that is still being drawn is the last one as well
		this.strokes.pop();
		this.endStroke();
		this.showStrokes();
		this.reportChange();

		return this;
	}

	/** nothing draws any more, what was drawn stays */
	private endStroke(): void {
		this.currentStroke = null;
		this.activePointer = null;
	}

	/** takes the stroke that is being drawn off the pad */
	private discardStroke(): void {
		if (this.currentStroke) {
			this.strokes.pop();
			this.endStroke();
			this.showStrokes();
		}
	}

	/** brings the pad in line with the strokes */
	private showStrokes(): void {
		if (this.strokes.length === 0) {
			// the next one to sign may use a finger again
			this.signedWithPen = false;
		}
		this.redraw();
		this.updateEmptyState();
	}

	/** puts what is on the pad into the value and tells the application */
	private reportChange(): void {
		const signed = this.isSigned();
		const value = signed ? (this.getCanvas()?.toDataURL("image/png") ?? "") : "";

		this.setProperty("value", value, true);
		this.fireChange({ value, signed });
	}

	/**
	 * Only an empty value is meaningful from outside: it clears the pad. A data
	 * URL is not drawn back onto the canvas, because the pad keeps its own
	 * strokes so it can follow a resize.
	 */
	setValue(value: string): this {
		if (!value && this.strokes.length > 0) {
			return this.clear();
		}

		this.setProperty("value", value, true);

		return this;
	}

	/**
	 * Stroke width in CSS pixels for the current size mode.
	 *
	 * This is the one ladder that cannot live in
	 * <code>themes/base/Sizing.less</code> with the others: it is not a style
	 * of an element but a number handed to the 2D context of the canvas, and
	 * CSS does not reach in there.
	 */
	private getLineWidth(): number {
		switch (this.getSize()) {
			case SizeMode.S:
				return 1.5;
			default:
			case SizeMode.M:
				return 2;
			case SizeMode.L:
				return 2.5;
			case SizeMode.XL:
				return 3;
			case SizeMode["2XL"]:
				return 3.5;
			case SizeMode["3XL"]:
				return 4;
			case SizeMode["4XL"]:
				return 4.5;
			case SizeMode["5XL"]:
				return 5;
			case SizeMode["6XL"]:
				return 5.5;
		}
	}

	private getCanvas(): HTMLCanvasElement | null {
		return this.getDomRef()?.querySelector("canvas") ?? null;
	}

	/**
	 * One of the buttons in the corner of the pad, made on first use.
	 */
	private getCornerButton(
		aggregation: "_clearButton" | "_undoButton",
		settings: { id: string; icon: string; tooltip: string; press: () => void },
	): Button {
		let button = this.getAggregation(aggregation) as Button | null;

		if (!button) {
			button = new Button(`${this.getId()}-${settings.id}`, {
				icon: settings.icon,
				press: settings.press,
			});
			button.addStyleClass("sizedSignaturePadButton");
			this.setAggregation(aggregation, button, true);
		}

		button.setSize(this.getSize());
		button.setEnabled(this.getEnabled());
		button.setTooltip(getText(settings.tooltip));

		return button;
	}

	/** the buttons in the corner, the one that clears the pad outermost */
	private getCornerButtons(): Button[] {
		const buttons: Button[] = [];

		if (this.getShowUndoButton()) {
			buttons.push(
				this.getCornerButton("_undoButton", {
					id: "undo",
					icon: "sap-icon://undo",
					tooltip: "SIGNATUREPAD_UNDO",
					press: () => {
						this.undo();
					},
				}),
			);
		}
		if (this.getShowClearButton()) {
			buttons.push(
				this.getCornerButton("_clearButton", {
					id: "clear",
					icon: "sap-icon://eraser",
					tooltip: "SIGNATUREPAD_CLEAR",
					press: () => {
						this.clear();
					},
				}),
			);
		}

		return buttons;
	}

	onAfterRendering(): void {
		const canvas = this.getCanvas();

		if (!canvas) {
			return;
		}

		this.detachPointerListeners(canvas);

		if (!this.getEnabled()) {
			// nobody hears the finger come up on a pad that was disabled under
			// it, so its stroke ends here
			this.discardStroke();
		} else {
			this.pointerListeners = {
				down: (event: PointerEvent) => {
					this.onPointerDown(event, canvas);
				},
				move: (event: PointerEvent) => {
					this.onPointerMove(event, canvas);
				},
				up: (event: PointerEvent) => {
					this.onPointerUp(event);
				},
				cancel: (event: PointerEvent) => {
					this.onPointerCancel(event);
				},
			};

			canvas.addEventListener("pointerdown", this.pointerListeners.down);
			canvas.addEventListener("pointermove", this.pointerListeners.move);
			canvas.addEventListener("pointerup", this.pointerListeners.up);
			canvas.addEventListener("pointercancel", this.pointerListeners.cancel);
		}

		if (this.resizeRegistration) {
			ResizeHandler.deregister(this.resizeRegistration);
		}
		this.resizeRegistration = ResizeHandler.register(this, () => {
			this.redraw();
		});

		this.redraw();
		this.updateEmptyState();
	}

	exit(): void {
		const canvas = this.getCanvas();

		this.detachTextChange();
		if (canvas) {
			this.detachPointerListeners(canvas);
		}
		if (this.resizeRegistration) {
			ResizeHandler.deregister(this.resizeRegistration);
			this.resizeRegistration = null;
		}
	}

	private detachPointerListeners(canvas: HTMLCanvasElement): void {
		if (this.pointerListeners) {
			canvas.removeEventListener("pointerdown", this.pointerListeners.down);
			canvas.removeEventListener("pointermove", this.pointerListeners.move);
			canvas.removeEventListener("pointerup", this.pointerListeners.up);
			canvas.removeEventListener("pointercancel", this.pointerListeners.cancel);
		}
		this.pointerListeners = null;
	}

	private getPoint(
		event: PointerEvent,
		canvas: HTMLCanvasElement,
	): { x: number; y: number } {
		const rect = canvas.getBoundingClientRect();

		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	/**
	 * Whether what comes down on the pad draws, while something else may still
	 * be on it.
	 */
	private isDrawing(event: PointerEvent): boolean {
		const active = this.activePointer;

		// the hand that holds the pen rests on the pad
		if (event.pointerType === "touch" && this.signedWithPen) {
			return false;
		}
		if (!active) {
			return true;
		}

		return (
			// the hand was there first, but it is the pen that signs
			(event.pointerType === "pen" && active.type === "touch") ||
			// a pointer that comes down again has been up in between, and the
			// first finger on the screen is alone there - the pad has missed
			// how the last stroke ended
			event.pointerId === active.id ||
			(event.isPrimary && event.pointerType === active.type)
		);
	}

	private onPointerDown(event: PointerEvent, canvas: HTMLCanvasElement): void {
		// the secondary mouse buttons open menus, they do not draw
		if (event.pointerType === "mouse" && event.button !== 0) {
			return;
		}

		// the browser must not scroll the page while a signature is drawn
		event.preventDefault();

		if (!this.isDrawing(event)) {
			return;
		}

		this.discardStroke();
		// the pointer keeps sending to the canvas even when it leaves it
		canvas.setPointerCapture(event.pointerId);

		this.activePointer = { id: event.pointerId, type: event.pointerType };
		this.currentStroke = [this.getPoint(event, canvas)];
		this.strokes.push(this.currentStroke);
		this.updateEmptyState();
	}

	private onPointerMove(event: PointerEvent, canvas: HTMLCanvasElement): void {
		if (!this.currentStroke || event.pointerId !== this.activePointer?.id) {
			return;
		}

		event.preventDefault();
		this.currentStroke.push(this.getPoint(event, canvas));
		this.redraw();
	}

	private onPointerUp(event: PointerEvent): void {
		if (!this.currentStroke || event.pointerId !== this.activePointer?.id) {
			return;
		}

		// a tap without a movement is not a stroke
		if (this.currentStroke.length < 2) {
			this.discardStroke();
			return;
		}

		if (this.activePointer.type === "pen") {
			this.signedWithPen = true;
		}
		this.endStroke();
		this.reportChange();
	}

	/**
	 * The device takes the pointer away: it has found out that it was the palm
	 * of the hand, or it needs it for a gesture of its own. Either way it was
	 * not meant as a stroke.
	 */
	private onPointerCancel(event: PointerEvent): void {
		if (event.pointerId === this.activePointer?.id) {
			this.discardStroke();
		}
	}

	/**
	 * Paints all strokes. The canvas is re-sized to its box first, because a
	 * canvas scales its content when the element is stretched.
	 */
	private redraw(): void {
		const canvas = this.getCanvas();
		const context = canvas?.getContext("2d");

		if (!canvas || !context) {
			return;
		}

		const ratio = window.devicePixelRatio || 1;
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;

		if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
			canvas.width = width * ratio;
			canvas.height = height * ratio;
		}

		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, width, height);

		context.lineWidth = this.getLineWidth();
		context.lineCap = "round";
		context.lineJoin = "round";
		context.strokeStyle = getComputedStyle(canvas).color;

		for (const stroke of this.strokes) {
			if (stroke.length < 2) {
				continue;
			}

			context.beginPath();
			context.moveTo(stroke[0].x, stroke[0].y);
			for (const point of stroke.slice(1)) {
				context.lineTo(point.x, point.y);
			}
			context.stroke();
		}
	}

	/**
	 * Shows or hides the placeholder without a re-rendering, so a stroke is
	 * never interrupted.
	 */
	private updateEmptyState(): void {
		this.getDomRef("frame")?.classList.toggle(
			"sizedSignaturePadSigned",
			this.isSigned(),
		);
	}

	static renderer = {
		apiVersion: 2,
		render(rm: RenderManager, control: SignaturePad) {
			const height = control.getHeight();
			// a share of the room around the pad is a matter of the whole
			// control, a height of its own is one of the frame: a text below
			// it does not take anything away from the signature
			const isShare = height.includes("%");
			const valueState = getShownValueState(control);

			rm.openStart("div", control);
			rm.class("sizedField");
			rm.class("sizedSignaturePad");
			rm.class(sizeClass(control.getSize()));
			rm.style("width", control.getWidth());
			if (isShare) {
				rm.style("height", height);
			}
			// without a role the pad could not carry a name
			rm.attr("role", "group");
			renderLabels(rm, control);
			renderDescription(rm, control);
			rm.openEnd();

			rm.openStart("div", control.getId() + "-frame");
			rm.class("sizedSignaturePadFrame");
			if (!control.getEnabled()) {
				rm.class("sizedSignaturePadDisabled");
			}
			if (valueState !== ValueState.None) {
				rm.class("sizedSignaturePadState");
				rm.class(`sizedSignaturePad${valueState}`);
			}
			if (control.isSigned()) {
				rm.class("sizedSignaturePadSigned");
			}
			if (!isShare) {
				rm.style("height", height);
			}
			rm.openEnd();

			// a canvas is no void element: without its end tag, a rendering
			// into a string would put everything after it inside it, where
			// the browser does not show it
			rm.openStart("canvas", control.getId() + "-canvas");
			rm.class("sizedSignaturePadCanvas");
			rm.openEnd();
			rm.close("canvas");

			// baseline and hint, both only decoration above the canvas
			rm.openStart("span", control.getId() + "-line");
			rm.class("sizedSignaturePadLine");
			rm.openEnd();
			rm.close("span");

			if (control.getPlaceholder()) {
				rm.openStart("span", control.getId() + "-placeholder");
				rm.class("sizedSignaturePadPlaceholder");
				rm.openEnd();
				rm.text(control.getPlaceholder());
				rm.close("span");
			}

			const buttons = control.getCornerButtons();

			if (buttons.length > 0) {
				rm.openStart("div", control.getId() + "-buttons");
				rm.class("sizedSignaturePadButtons");
				rm.openEnd();
				for (const button of buttons) {
					rm.renderControl(button);
				}
				rm.close("div");
			}

			rm.close("div");
			renderStateText(rm, control);
			rm.close("div");
		},
	};
}

// disabled along with a disabled container - a Toolbar, say - like the
// controls of sap.m: getEnabled answers for the nearest ancestor as well
EnabledPropagator.call(SignaturePad.prototype);
