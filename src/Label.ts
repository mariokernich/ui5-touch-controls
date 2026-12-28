import SapMLabel from "sap/m/Label";
import type { MetadataOptions } from "sap/ui/core/Element";
import { ISized, SizeMode, sizeClass } from "./library";
import { getEffectiveSize } from "./size";

/**
 * A <code>sap.m.Label</code> in the touch sizes.
 *
 * It does everything the original does - point at a field with
 * <code>labelFor</code>, show that the field is required, stand in a form -
 * and follows the <code>size</code> property besides, so that what stands over
 * a big field can be read from as far away as the field itself.
 *
 * @namespace ui5.touch.controls
 */
export default class Label extends SapMLabel implements ISized {
	/** the class of the size that is on the element */
	private shownSize = "";

	static readonly metadata: MetadataOptions = {
		interfaces: ["ui5.touch.controls.ISized"],
		properties: {
			/**
			 * Touch size of the label.
			 */
			size: {
				type: "ui5.touch.controls.SizeMode",
				group: "Appearance",
				defaultValue: SizeMode.M,
			},
		},
	};

	constructor(idOrSettings?: string | $LabelSettings_1);
	constructor(id?: string, settings?: $LabelSettings_1);
	constructor(id?: string, settings?: $LabelSettings_1) {
		super(id, settings);
		this.addStyleClass("sizedLabel");
	}

	/**
	 * The size of the control: the one it was given, or the one set for the
	 * place it is in, see {@link ui5.touch.controls.DefaultSize}.
	 */
	getSize(): SizeMode {
		return getEffectiveSize(this);
	}

	onBeforeRendering(...args: unknown[]): void {
		// the older releases of sap.m.Label have none
		(
			SapMLabel.prototype as { onBeforeRendering?: (...args: unknown[]) => void }
		).onBeforeRendering?.apply(this, args);

		// the original draws the label, all there is to add is a class
		const size = sizeClass(this.getSize());

		if (size !== this.shownSize) {
			if (this.shownSize) {
				this.removeStyleClass(this.shownSize);
			}
			this.addStyleClass(size);
			this.shownSize = size;
		}
	}

	// draws like the original; without a renderer of its own UI5 would go
	// looking for a module named after this control
	static renderer = {
		apiVersion: 2,
	};
}
