import type Control from "sap/ui/core/Control";
import type UI5Element from "sap/ui/core/Element";
import type ManagedObject from "sap/ui/base/ManagedObject";
import { SizeMode } from "./library";

/*
 * Where a control gets its size from when it is not given one of its own. What
 * an application calls is DefaultSize; this is what the controls read.
 */

/** the key of the custom data a container carries its size under */
const DATA_KEY = "touchSize";

/** the size of the application, null while every control keeps its own */
let applicationSize: SizeMode | null = null;

/** remembers the size of the application */
export function setApplicationSize(size: SizeMode | null): void {
	applicationSize = size;
}

/** writes the size a container hands to what is in it, null takes it away */
export function setContainerSize(container: Control, size: SizeMode | null): void {
	container.data(DATA_KEY, size);
}

/** what is around an object, for the root of a component its container */
export function getContainer(object: ManagedObject): ManagedObject | null {
	return (
		(
			object as unknown as { getEventingParent(): ManagedObject | null | undefined }
		).getEventingParent() ?? null
	);
}

/** the size written on this very object, if it is one of the sizes */
function getOwnSize(object: ManagedObject): SizeMode | null {
	if (!object.isA<UI5Element>("sap.ui.core.Element")) {
		return null;
	}

	// custom data takes anything, and a view is typed by hand
	const size: unknown = object.data(DATA_KEY);

	return typeof size === "string" && size in SizeMode ? (size as SizeMode) : null;
}

/**
 * The size set for the place an object is in: by the nearest container that
 * has one, or by the application.
 */
export function getDefaultSize(object?: ManagedObject | null): SizeMode | null {
	let current = object ?? null;

	while (current) {
		const size = getOwnSize(current);

		if (size) {
			return size;
		}
		current = getContainer(current);
	}

	return applicationSize;
}

/**
 * The size of a control: its own if it was given one - <code>M</code>
 * included -, or the one set for the place it is in.
 */
export function getEffectiveSize(control: Control): SizeMode {
	return (
		(control.isPropertyInitial("size") ? getDefaultSize(control) : null) ??
		(control.getProperty("size") as SizeMode)
	);
}
