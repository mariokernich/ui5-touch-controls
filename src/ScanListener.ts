import InstanceManager from "sap/m/InstanceManager";
import type Control from "sap/ui/core/Control";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";
import ScanDetector, { cutFrame, ScanKey } from "./ScanDetector";
import type { NativeField, TextSelection } from "./caret";
import { readSelection } from "./caret";
import { closestElement } from "./compat";
import { getContainer } from "./size";

/** the types of an input that are typed into */
const TEXT_TYPES = [
	"text",
	"search",
	"tel",
	"url",
	"email",
	"password",
	"number",
	"date",
	"time",
	"",
];

/** a field that takes what a scanner types */
function isTextField(target: EventTarget | null | undefined): target is NativeField {
	return (
		target instanceof HTMLTextAreaElement ||
		(target instanceof HTMLInputElement &&
			TEXT_TYPES.includes(target.getAttribute("type") ?? ""))
	);
}

/**
 * Takes the scans of a barcode scanner wherever the focus is.
 *
 * {@link ui5.touch.controls.BarcodeInput} is a field to scan into. Often there
 * is no such field, or nobody should have to tap it first: scanning an article
 * is to open it, whatever is on the page. This element listens for that. It
 * shows nothing and belongs into the <code>dependents</code> of the page:
 *
 * <pre>
 * &lt;Page&gt;
 *     &lt;dependents&gt;
 *         &lt;tc:ScanListener scan=".onScan" /&gt;
 *     &lt;/dependents&gt;
 * &lt;/Page&gt;
 * </pre>
 *
 * It listens as long as the control it depends on is on the screen, and not
 * covered by a dialog. A {@link ui5.touch.controls.BarcodeInput} that has the
 * focus takes its scans itself.
 *
 * Like there, the scanner has to work as a keyboard and end a code with
 * <kbd>Enter</kbd>. If the focus is in another field, the code runs through it
 * and is taken out again as soon as it turns out to be a scan, and the
 * <kbd>Enter</kbd> does not reach it.
 *
 * @namespace ui5.touch.controls
 */
export default class ScanListener extends UI5Element {
	/** tells a scan from what a person types */
	private readonly detector = new ScanDetector();
	/** the field the characters run into, and what was in it before */
	private touched: { field: NativeField; text: TextSelection } | null = null;
	// Written by init, which UI5 calls from the constructor of the base class
	// - that is, before the field declarations of this class are applied.
	// Declared, it is a type and nothing else, so nothing is written over what
	// init put there.
	private declare listener: (event: KeyboardEvent) => void;

	static readonly metadata: MetadataOptions = {
		properties: {
			/**
			 * Whether scans are taken.
			 */
			enabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * The longest gap between two keys that still counts as a scan, in
			 * milliseconds. A scanner sends a character every few
			 * milliseconds, a person takes far longer.
			 */
			scanTimeout: { type: "int", group: "Behavior", defaultValue: 50 },
			/**
			 * Number of characters a scan has to have at least.
			 */
			minLength: { type: "int", group: "Behavior", defaultValue: 3 },
			/**
			 * Characters the scanner puts in front of every code. They are cut
			 * off the reported value.
			 */
			prefix: { type: "string", group: "Behavior", defaultValue: "" },
			/**
			 * Characters the scanner appends to every code, before the
			 * <kbd>Enter</kbd>. They are cut off the reported value.
			 */
			suffix: { type: "string", group: "Behavior", defaultValue: "" },
		},
		events: {
			/**
			 * Fired when a code was scanned.
			 */
			scan: {
				parameters: {
					/**
					 * The code without <code>prefix</code> and
					 * <code>suffix</code>.
					 */
					value: { type: "string" },
					/**
					 * The code as it arrived from the scanner.
					 */
					rawValue: { type: "string" },
				},
			},
		},
	};

	constructor(idOrSettings?: string | $ScanListenerSettings);
	constructor(id?: string, settings?: $ScanListenerSettings);
	constructor(id?: string, settings?: $ScanListenerSettings) {
		super(id, settings);
	}

	init(): void {
		this.listener = (event) => {
			this.handleKey(event);
		};
		// on the way down to the field, so that the Enter of a scan can be
		// kept from it
		document.addEventListener("keydown", this.listener, true);
	}

	exit(): void {
		document.removeEventListener("keydown", this.listener, true);
		this.touched = null;
	}

	/** the control the element depends on, whatever stands between them */
	private getOwner(): Control | null {
		let owner = this.getParent();

		while (owner && !owner.isA<Control>("sap.ui.core.Control")) {
			owner = getContainer(owner);
		}

		return owner;
	}

	/** whether the owner is on the screen, and not behind a dialog */
	private isOnTop(): boolean {
		const dom = this.getOwner()?.getDomRef();

		if (
			!dom ||
			dom.getClientRects().length === 0 ||
			getComputedStyle(dom).visibility === "hidden"
		) {
			return false;
		}

		const dialogs = InstanceManager.getOpenDialogs();
		const top = dialogs[dialogs.length - 1]?.getDomRef();

		return !top || top.contains(dom) || dom.contains(top);
	}

	/** whether the key is meant for this listener */
	private isListening(event: KeyboardEvent, target: EventTarget | undefined): boolean {
		return (
			this.getEnabled() &&
			// a shortcut, or a character that is still being put together
			!event.ctrlKey &&
			!event.altKey &&
			!event.metaKey &&
			!event.isComposing &&
			!(
				target instanceof HTMLElement &&
				closestElement(target)?.isA("ui5.touch.controls.BarcodeInput")
			) &&
			this.isOnTop()
		);
	}

	private handleKey(event: KeyboardEvent): void {
		// the target of an event from within a web component is the component
		const target = event.composedPath()[0];

		if (!this.isListening(event, target)) {
			this.detector.reset();
			this.touched = null;
			return;
		}

		const key = this.detector.handleKey(event, {
			scanTimeout: this.getScanTimeout(),
			minLength: this.getMinLength(),
		});

		switch (key) {
			case ScanKey.First:
				// the character is not in the field yet
				this.touched = isTextField(target)
					? { field: target, text: readSelection(target) }
					: null;
				break;
			case ScanKey.Next:
				if (event.key === " " && !isTextField(target)) {
					// the space of a code does not press the button that
					// happens to have the focus
					event.preventDefault();
				}
				break;
			case ScanKey.Scan:
				this.handleScan(event);
				break;
			case ScanKey.Enter:
				this.detector.reset();
				this.touched = null;
				break;
			case ScanKey.Other:
				break;
		}
	}

	private handleScan(event: KeyboardEvent): void {
		const rawValue = this.detector.getCharacters();

		this.detector.reset();
		// the Enter belongs to the scan: no form is submitted and no button
		// is pressed by it
		event.preventDefault();
		event.stopPropagation();
		this.restoreField();

		this.fireScan({
			value: cutFrame(rawValue, this.getPrefix(), this.getSuffix()),
			rawValue: rawValue,
		});
	}

	/** Takes the code out of the field it has run into. */
	private restoreField(): void {
		const touched = this.touched;

		this.touched = null;
		if (!touched || touched.field.readOnly || touched.field.disabled) {
			return;
		}

		const { field, text } = touched;

		field.value = text.value;
		if (field.selectionStart !== null) {
			field.setSelectionRange(text.start, text.end);
		}
		// the control around it has taken the characters over, and takes the
		// old text back the same way
		field.dispatchEvent(new Event("input", { bubbles: true }));
	}
}
