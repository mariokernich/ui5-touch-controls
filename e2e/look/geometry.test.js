/**
 * Measures the controls instead of looking at them: a picture does not show
 * that something is a pixel too low, and nobody looks at every width.
 */

const { OWN_ROWS, open, settle } = require("./page");

/**
 * half a pixel is what the rounding of a browser can make up, and Safari lays
 * out in steps of 1/64 of a pixel
 */
const TOLERANCE = 0.5 + 1 / 64;

/** the smallest target WCAG 2.2 allows, and the one a finger needs */
const SMALLEST_TARGET = 24;
const FINGER_TARGET = 44;

/** the sizes that are made for fingers; S and M are for a mouse */
const FINGER_SIZES = ["L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"];

/** the longest a movement may take; the one of HoldButton is its function */
const LONGEST_MOVEMENT = 0.2;

/** a name for an element that somebody finds again */
const DESCRIBE = `(element) => {
	const row = element.closest(".touchTestRow");
	const card = element.closest(".touchTestCard");
	return [
		card?.querySelector("h2")?.textContent,
		row?.querySelector(".touchTestCaption")?.textContent,
		element.id || element.className,
	].filter(Boolean).join(" / ");
}`;

/** what sticks out of the room it has, or makes the page scroll sideways */
function findOverflow() {
	return browser.execute(
		(rows, tolerance, describeSource) => {
			const describe = new Function(`return ${describeSource}`)();
			const found = [];
			const page = document.querySelector("#content .sapMPage > section");

			if (page.scrollWidth > page.clientWidth) {
				found.push(`the page scrolls sideways: ${page.scrollWidth} in ${page.clientWidth}`);
			}
			for (const room of document.querySelectorAll(`${rows} .touchTestControls`)) {
				const limit = room.getBoundingClientRect();

				for (const element of room.querySelectorAll("*")) {
					const box = element.getBoundingClientRect();
					// what is only there for a screen reader is a pixel wide
					if (box.width <= 1 || box.height <= 1) {
						continue;
					}
					if (box.right > limit.right + tolerance || box.left < limit.left - tolerance) {
						// one that is cut off by something around it does not stick out
						let clip = element.parentElement;
						while (clip !== room && getComputedStyle(clip).overflowX === "visible") {
							clip = clip.parentElement;
						}
						if (clip === room) {
							found.push(
								`${describe(element)}: ${Math.round(box.left)} to ${Math.round(box.right)} in ${Math.round(limit.left)} to ${Math.round(limit.right)}`,
							);
							break;
						}
					}
				}
			}

			return found;
		},
		OWN_ROWS,
		TOLERANCE,
		DESCRIBE,
	);
}

describe("the room the controls take", () => {
	for (const width of [320, 480, 768, 1280, 2560]) {
		it(`is theirs at a width of ${width} px`, async () => {
			await open({ width });
			expect(await findOverflow()).toEqual([]);
		});
	}

	it("is theirs from right to left as well", async () => {
		await open({ width: 320, rtl: true });
		expect(await findOverflow()).toEqual([]);
	});
});

describe("the controls", () => {
	before(async () => {
		await open();
	});

	it("are targets a finger hits", async () => {
		const tooSmall = await browser.execute(
			(rows, smallest, finger, fingerSizes, describeSource) => {
				const describe = new Function(`return ${describeSource}`)();
				const targets =
					"button, input, textarea, [role=button], [role=checkbox], [role=radio], [role=switch], [role=combobox], [role=option]";
				const found = [];

				for (const element of document.querySelectorAll(
					targets.split(", ").map((target) => `${rows} .touchTestControls ${target}`).join(", "),
				)) {
					// an input is hit through the frame around it, and a second one
					// inside a control is only there for the form
					const target =
						element.closest("[role=checkbox], [role=radio], [role=switch]") ??
						(element.matches("input, textarea") ? element.parentElement : element);
					const box = target.getBoundingClientRect();
					if (box.width === 0 || box.height === 0 || getComputedStyle(target).visibility === "hidden") {
						continue;
					}
					const size = element
						.closest("[class*='sizedSize']")
						?.className.match(/sizedSize(\w+)/)?.[1];
					const needed = fingerSizes.includes(size) ? finger : smallest;
					// what is lower than that may still be hit above and below it
					const middle = box.left + box.width / 2;
					const reach = needed / 2 - 0.5;
					target.scrollIntoView({ block: "center" });
					const { top } = target.getBoundingClientRect();
					const hits = [top + box.height / 2 - reach, top + box.height / 2 + reach].every((y) =>
						target.contains(document.elementFromPoint(middle, y)),
					);
					// a control in a row of its kind may be narrow, but not low
					if ((box.height < needed - 0.5 && !hits) || box.width < smallest - 0.5) {
						found.push(
							`${describe(element)}: ${box.width.toFixed(1)} x ${box.height.toFixed(1)} at ${size ?? "no size"}`,
						);
					}
				}

				return found;
			},
			OWN_ROWS,
			SMALLEST_TARGET,
			FINGER_TARGET,
			FINGER_SIZES,
			DESCRIBE,
		);

		expect(tooSmall).toEqual([]);
	});

	it("have their icons in the middle", async () => {
		const offCenter = await browser.execute(
			(rows, tolerance, describeSource) => {
				const describe = new Function(`return ${describeSource}`)();
				const found = [];

				for (const button of document.querySelectorAll(`${rows} .sizedButton`)) {
					const icon = button.querySelector(".sapUiIcon");
					// the icon of a button with a text is beside it
					if (!icon || button.textContent.trim() !== "") {
						continue;
					}
					const outer = button.getBoundingClientRect();
					const inner = icon.getBoundingClientRect();
					const x = inner.left + inner.width / 2 - (outer.left + outer.width / 2);
					const y = inner.top + inner.height / 2 - (outer.top + outer.height / 2);
					if (Math.abs(x) > tolerance || Math.abs(y) > tolerance) {
						found.push(`${describe(button)}: ${x.toFixed(2)}, ${y.toFixed(2)}`);
					}
				}

				return found;
			},
			OWN_ROWS,
			TOLERANCE,
			DESCRIBE,
		);

		expect(offCenter).toEqual([]);
	});

	it("are level with each other in every size", async () => {
		const uneven = await browser.execute(async (tolerance) => {
			const names = [
				"Button",
				"HoldButton",
				"Input",
				"BarcodeInput",
				"Select",
				"ComboBox",
				"DatePicker",
				"TimePicker",
				"StepInput",
				"PinInput",
			];
			const [HBox, library, ...classes] = await new Promise((resolve, reject) => {
				sap.ui.require(
					["sap/m/HBox", "ui5/touch/controls/library", ...names.map((name) => `ui5/touch/controls/${name}`)],
					(...modules) => resolve(modules),
					reject,
				);
			});
			const found = [];
			const host = document.createElement("div");
			host.style.cssText = "position:fixed;top:0;left:0;width:4000px;visibility:hidden";
			document.body.append(host);

			for (const size of Object.values(library.SizeMode)) {
				const controls = classes.map((Class) => new Class({ size }));
				const row = new HBox({ items: controls, alignItems: "Start" });
				row.placeAt(host);
				sap.ui.getCore().applyChanges();

				// a step input has the space around its buttons inside of it
				const boxes = controls.map((control) =>
					(control.getDomRef("minus") ?? control.getDomRef()).getBoundingClientRect(),
				);
				const height = boxes[0].height;
				boxes.forEach((box, index) => {
					if (Math.abs(box.height - height) > tolerance || Math.abs(box.top - boxes[0].top) > tolerance) {
						found.push(`${names[index]} at ${size}: ${box.height} next to a Button of ${height}`);
					}
				});
				row.destroy();
			}
			host.remove();

			return found;
		}, TOLERANCE);

		expect(uneven).toEqual([]);
	});

	it("do not move when the mouse is over them", async () => {
		const rowsOnPage = await $$(`${OWN_ROWS} .touchTestControls > .sapMFlexItem:first-child`);
		const seen = new Set();
		const moved = [];
		const boxes = (element) =>
			browser.execute(
				(root) =>
					[root, ...root.querySelectorAll("*")].map((part) => {
						const box = part.getBoundingClientRect();
						return [box.left, box.top, box.width, box.height].map((value) => value.toFixed(1)).join(" ");
					}),
				element,
			);

		for (const row of rowsOnPage) {
			const name = await browser.execute(
				(element) => element.closest(".touchTestCard")?.querySelector("h2")?.textContent,
				row,
			);
			// once for each control: hovering is the only thing here that takes time
			if (seen.has(name)) {
				continue;
			}
			seen.add(name);
			await row.scrollIntoView({ block: "center" });
			const before = await boxes(row);
			await row.moveTo();
			await settle();
			const after = await boxes(row);
			if (before.join() !== after.join()) {
				moved.push(name);
			}
		}

		expect(seen.size).toBeGreaterThan(20);
		expect(moved).toEqual([]);
	});

	it("show where the focus is", async () => {
		const invisible = await browser.execute(
			(rows, describeSource) => {
				const describe = new Function(`return ${describeSource}`)();
				const found = [];
				const look = (root) =>
					[root, ...root.querySelectorAll("*")]
						.flatMap((part) => [
							getComputedStyle(part),
							getComputedStyle(part, "::before"),
							getComputedStyle(part, "::after"),
						])
						.map((style) => ({
							drawn: [
								style.outlineStyle === "none" ? "" : `${style.outlineWidth} ${style.outlineColor}`,
								style.boxShadow,
								`${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
								style.content,
							].join("|"),
							width: Math.max(
								style.outlineStyle === "none" ? 0 : parseFloat(style.outlineWidth),
								style.borderTopStyle === "none" ? 0 : parseFloat(style.borderTopWidth),
								...[...style.boxShadow.matchAll(/(-?[\d.]+)px/g)].map((match) => parseFloat(match[1])),
							),
						}));

				for (const root of document.querySelectorAll(`${rows} .touchTestControls > .sapMFlexItem > *`)) {
					const target = [root, ...root.querySelectorAll("*")].find(
						(element) => element.tabIndex === 0 && !element.disabled && element.getClientRects().length > 0,
					);
					if (!target) {
						continue;
					}
					const before = look(root);
					target.focus({ preventScroll: true });
					sap.ui.getCore().applyChanges();
					if (!root.contains(document.activeElement)) {
						found.push(`${describe(root)}: does not take the focus`);
						continue;
					}
					const after = look(root);
					const ring = after.some(
						(part, index) => part.drawn !== before[index]?.drawn && part.width >= 2,
					);
					if (!ring) {
						found.push(`${describe(root)}: nothing of 2 px or more is drawn`);
					}
					document.activeElement.blur();
				}

				return found;
			},
			OWN_ROWS,
			DESCRIBE,
		);

		expect(invisible).toEqual([]);
	});

	it("move for a moment only, and not at all for whoever does not want it", async () => {
		const { slow, still } = await browser.execute((longest) => {
			const seconds = (value) =>
				value.split(",").map((part) => parseFloat(part) * (part.trim().endsWith("ms") ? 0.001 : 1));
			const slow = [];
			const walk = (rules) => {
				for (const rule of rules) {
					if (rule.cssRules?.length) {
						walk(rule.cssRules);
					}
					const { transitionDuration = "", animationDuration = "" } = rule.style ?? {};
					for (const value of [transitionDuration, animationDuration]) {
						// the time of a HoldButton is a variable, and not a movement
						// but what is left to be held
						if (value && !value.includes("var(") && Math.max(...seconds(value)) > longest) {
							slow.push(`${rule.selectorText}: ${value}`);
						}
					}
				}
			};
			for (const sheet of document.styleSheets) {
				if (sheet.href?.includes("ui5/touch/controls/themes")) {
					walk(sheet.cssRules);
				}
			}

			// this browser asks for reduced motion, see wdio.look.conf.js
			const still = [];
			for (const part of document.querySelectorAll(".touchTestControls [class*='sized']")) {
				for (const pseudo of [null, "::before", "::after"]) {
					const style = getComputedStyle(part, pseudo);
					const moves = style.transitionProperty
						.split(", ")
						.some((property) => /all|left|right|top|bottom|width|height|transform|margin/.test(property));
					if (moves && Math.max(...seconds(style.transitionDuration)) > 0) {
						still.push(`${part.className}${pseudo ?? ""}: ${style.transitionProperty}`);
					}
				}
			}

			return { slow, still: [...new Set(still)] };
		}, LONGEST_MOVEMENT);

		expect({ slow, still }).toEqual({ slow: [], still: [] });
	});
});
