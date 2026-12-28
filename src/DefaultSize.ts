import type Control from "sap/ui/core/Control";
import type UI5Element from "sap/ui/core/Element";
import type ManagedObject from "sap/ui/base/ManagedObject";
import BaseObject from "sap/ui/base/Object";
import { forEachElement } from "./compat";
import type { SizeMode } from "./library";
import {
	getContainer,
	getDefaultSize,
	setApplicationSize,
	setContainerSize,
} from "./size";

/** whether the element is the container or somewhere in it */
function isInside(element: ManagedObject, container: Control): boolean {
	let current: ManagedObject | null = element;

	while (current && current !== container) {
		current = getContainer(current);
	}

	return current === container;
}

/**
 * The size of all controls that are not given one of their own.
 *
 * A terminal is usually built in one size. It is said once, for the whole
 * application or for a container with everything in it, instead of on every
 * control:
 *
 * <pre>
 * DefaultSize.set(SizeMode.XL);
 * DefaultSize.set(SizeMode["3XL"], this.byId("footer"));
 * </pre>
 *
 * In a view, a container carries the size as custom data with the key
 * <code>touchSize</code>:
 *
 * <pre>
 * &lt;Page
 *     xmlns:app="http://schemas.sap.com/sapui5/extension/sap.ui.core.CustomData/1"
 *     app:touchSize="XL"&gt;
 * </pre>
 *
 * The nearest one counts: the <code>size</code> of the control itself, then
 * the containers around it from the inside out, then the application. Where
 * none of them says anything, a control has the size it always had.
 *
 * A dialog that belongs to no view is in no container either, so only the size
 * of the application reaches it.
 *
 * @namespace ui5.touch.controls
 */
export default class DefaultSize extends BaseObject {
	/**
	 * Sets the size for the application, or for a container with everything in
	 * it. What is already on the screen follows.
	 *
	 * @param size the size, <code>null</code> to take it back
	 * @param container the control the size is for, without one it is for the
	 *   whole application
	 */
	static set(size: SizeMode | null, container?: Control): void {
		if (container) {
			setContainerSize(container, size);
		} else {
			setApplicationSize(size);
		}

		forEachElement((element: UI5Element) => {
			if (
				element.isA("ui5.touch.controls.ISized") &&
				element.isPropertyInitial("size") &&
				(!container || isInside(element, container))
			) {
				element.invalidate();
			}
		});
	}

	/**
	 * The size a control gets in this place if it is not given one.
	 *
	 * @param container where to look, without one it is the application
	 * @returns the size, or <code>null</code> where none was set
	 */
	static get(container?: Control): SizeMode | null {
		return getDefaultSize(container);
	}
}
