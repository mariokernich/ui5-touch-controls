/**
 * Puts a control next to its sap.m original, in every theme, and compares what
 * tells one state from the other: colors, lines and how pale it is. High
 * contrast is the one that counts most, it has next to nothing but the line.
 */

const { open } = require("./page");

const THEMES = [
	"sap_horizon",
	"sap_horizon_dark",
	"sap_horizon_hcb",
	"sap_horizon_hcw",
	"sap_fiori_3",
	"sap_fiori_3_dark",
	"sap_fiori_3_hcb",
	"sap_fiori_3_hcw",
];

/** What is different, one line for each. */
function compare() {
	return browser.execute(async () => {
		const names = [
			"Button", "CheckBox", "ComboBox", "DatePicker", "Input", "Link",
			"RadioButton", "Select", "Switch", "TextArea", "TimePicker",
		];
		const load = (library) =>
			new Promise((resolve, reject) => {
				sap.ui.require(names.map((name) => `${library}/${name}`), (...all) => resolve(all), reject);
			});
		const own = await load("ui5/touch/controls");
		const original = await load("sap/m");
		const host = document.createElement("div");
		document.body.append(host);
		const found = [];

		/** both controls with the same settings, and what is to be the same about them */
		const pair = (name, settings, ownLook, originalLook = ownLook) => {
			const index = names.indexOf(name);
			const [a, b] = [own[index], original[index]].map((Type) => {
				const control = new Type({ ...settings });
				control.placeAt(host);
				return control;
			});
			sap.ui.getCore().applyChanges();
			const looks = [ownLook(a.getDomRef()), originalLook(b.getDomRef())].map((look) => JSON.stringify(look));
			if (looks[0] !== looks[1]) {
				found.push(`${name} ${JSON.stringify(settings)}: ${looks[0]} instead of ${looks[1]}`);
			}
			a.destroy();
			b.destroy();
		};
		const style = (element, part) => getComputedStyle(element, part);

		const states = [
			{},
			{ editable: false },
			...["Error", "Warning", "Success", "Information"].map((valueState) => ({ valueState })),
		];
		for (const state of states) {
			pair(
				"CheckBox",
				state,
				(root) => style(root.querySelector(".sizedCheckBoxBox")).borderTopStyle,
				(root) => style(root.querySelector(".sapMCbBg")).borderTopStyle,
			);
			pair(
				"RadioButton",
				state,
				(root) => style(root.querySelector(".sizedRadioButtonCircle")).borderTopStyle,
				(root) => (style(root.querySelector(".sapMRbBOut")).strokeDasharray === "none" ? "solid" : "dashed"),
			);
		}

		for (const enabled of [true, false]) {
			pair(
				"CheckBox",
				{ selected: true, enabled },
				(root) => style(root.querySelector(".sizedCheckBoxBox"), "::before").color,
				(root) => style(root.querySelector(".sapMCbMark"), "::before").color,
			);
			pair(
				"RadioButton",
				{ selected: true, enabled },
				(root) => style(root.querySelector(".sizedRadioButtonCircle"), "::before").backgroundColor,
				(root) => style(root.querySelector(".sapMRbBInn")).fill,
			);
		}

		for (const settings of [{}, { subtle: true }, { emphasized: true }, { enabled: false }]) {
			pair("Link", { text: "Terms", ...settings }, (root) => {
				const { color, opacity, textDecorationLine } = style(root);
				return [color, opacity, textDecorationLine];
			});
		}

		const types = [
			"Default", "Emphasized", "Critical", "Negative", "Success", "Neutral", "Accept", "Reject",
			"Attention", "Transparent", "Ghost", "Back", "Up",
		];
		for (const type of types) {
			const look = (frame, content) => {
				const { borderTopWidth, borderTopColor, backgroundColor } = style(frame);
				const { color, fontFamily, fontWeight } = style(content);
				// a theme has a bold font, or makes one of the ordinary font
				const bold = Number(fontWeight) >= 600 || /^[^,]*bold/i.test(fontFamily);
				return [borderTopWidth, borderTopColor, backgroundColor, color, bold];
			};
			pair(
				"Button",
				{ text: "Save", type },
				(root) => look(root, root.querySelector(".sizedButtonContent")),
				(root) => look(root.querySelector(".sapMBtnInner"), root.querySelector(".sapMBtnContent")),
			);
		}

		for (const valueState of ["None", "Error", "Warning", "Success", "Information"]) {
			for (const name of ["Input", "TextArea", "ComboBox", "DatePicker", "TimePicker"]) {
				pair(name, { placeholder: "Name", valueState }, (root) => {
					const field = root.querySelector("input, textarea");
					const { color, fontStyle } = style(field, "::placeholder");
					return [color, fontStyle];
				});
			}
		}

		/** the palest there is in a control, everything around it counted in */
		const palest = (root) =>
			Math.min(
				...[root, ...root.querySelectorAll("*")]
					.filter((element) => element.getBoundingClientRect().width > 2)
					.map((element) => {
						let opacity = 1;
						for (let part = element; part !== host; part = part.parentElement) {
							opacity *= Number(style(part).opacity);
						}
						return Math.round(opacity * 100) / 100;
					}),
			);
		for (const name of names) {
			// how pale a sap.m.Select is depends on the theme, half of them
			// have it unlike every other field
			if (name !== "Select") {
				pair(name, { enabled: false }, palest);
			}
		}

		pair(
			"TextArea",
			{ editable: false },
			(root) => style(root.querySelector(".sizedTextAreaContentWrapper")).borderTopStyle,
			(root) => {
				const line = style(root.querySelector(".sapMInputBaseContentWrapper")).borderTopStyle;
				// UI5 1.102 only underlines it, which looks like an error
				return line === "none" ? "dashed" : line;
			},
		);

		host.remove();
		return found;
	});
}

describe("next to the original", () => {
	for (const theme of THEMES) {
		it(`is told apart by the same things in ${theme}`, async () => {
			await open({ theme });

			expect(await compare()).toEqual([]);
		});
	}
});
