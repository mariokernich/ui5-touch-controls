import Item from "sap/ui/core/Item";
import Event from "sap/ui/base/Event";
import { ValueState } from "sap/ui/core/library";
import { CSSSize } from "sap/ui/core/library";
import { SizeMode } from "ui5/touch/controls/library";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import KeyboardBase from "ui5/touch/controls/KeyboardBase";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./ComboBox" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $ComboBoxSettings extends $ControlSettings {

        /**
         * The text in the field. Free text is allowed - without a matching
        item <code>selectedKey</code> is empty.
         */
        value?: string | PropertyBindingInfo;

        /**
         * Key of the selected item, empty when the value matches no item.
         */
        selectedKey?: string | PropertyBindingInfo;

        /**
         * Placeholder text shown while the field is empty.
         */
        placeholder?: string | PropertyBindingInfo;

        /**
         * Indicates whether the user can interact with the control.
         */
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Defines whether the value can be changed by the user. A read-only
        combo box shows its value without the arrow.
         */
        editable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        valueState?: ValueState | PropertyBindingInfo | `{${string}}`;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        valueStateText?: string | PropertyBindingInfo;

        /**
         * Width of the field.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Indicates whether the rows of the list show the
        <code>additionalText</code> of their item as a second value at the
        end of the row. Only <code>sap.ui.core.ListItem</code> carries that
        text; plain items are shown without one.
        
        Unlike <code>sap.m.ComboBox</code> the second value is never part
        of what the typed text is matched against - that is what
        <code>filterSecondaryValues</code> does there, and it is not
        supported here.
         */
        showSecondaryValues?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * The heading over the list on a phone, where the list takes the
        whole screen and the field it belongs to is behind it. An empty
        title falls back to <code>Select</code> in the language the
        application runs in, the way <code>sap.m.ComboBox</code> does.
        
        Nothing is shown of it on a larger screen: there the list is a
        popover on the field and needs no heading to say what it is.
         */
        pickerTitle?: string | PropertyBindingInfo;

        /**
         * Touch size of the field and of the rows in the list.
         */
        size?: SizeMode | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * Indicates whether the keyboard in the
                     *
        {@link #getKeyboard keyboard}
         aggregation is shown in
                     * a popover below the field while the field has the focus.
                     *
                     * Without a keyboard in that aggregation the property has no effect.
                     * With one, the device does not bring up its own keyboard.
                     *
                     * On a phone it has no effect either: the list takes the whole screen
                     * there and brings a field of its own, which is typed into with the
                     * keyboard of the device.
         */
        showKeyboard?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * The items of the combo box.
         */
        items?: Item[] | Item | AggregationBindingInfo | `{${string}}`;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. While it is open the list
                     * keeps clear of it. Its Enter key closes the list and fires
                     * <code>change</code>.
         */
        keyboard?: KeyboardBase;

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when the value is committed - by picking an item, by
        pressing <kbd>Enter</kbd> or when the field loses the focus.
         */
        change?: (event: ComboBox$ChangeEvent) => void;

        /**
         * Fired when the user picks an item from the list.
         */
        selectionChange?: (event: ComboBox$SelectionChangeEvent) => void;
    }

    export default interface ComboBox {

        // property: value

        /**
         * The text in the field. Free text is allowed - without a matching
        item <code>selectedKey</code> is empty.
         */
        getValue(): string;

        /**
         * The text in the field. Free text is allowed - without a matching
        item <code>selectedKey</code> is empty.
         */
        setValue(value: string): this;

        // property: selectedKey

        /**
         * Key of the selected item, empty when the value matches no item.
         */
        getSelectedKey(): string;

        /**
         * Key of the selected item, empty when the value matches no item.
         */
        setSelectedKey(selectedKey: string): this;

        // property: placeholder

        /**
         * Placeholder text shown while the field is empty.
         */
        getPlaceholder(): string;

        /**
         * Placeholder text shown while the field is empty.
         */
        setPlaceholder(placeholder: string): this;

        // property: enabled

        /**
         * Indicates whether the user can interact with the control.
         */
        getEnabled(): boolean;

        /**
         * Indicates whether the user can interact with the control.
         */
        setEnabled(enabled: boolean): this;

        // property: editable

        /**
         * Defines whether the value can be changed by the user. A read-only
        combo box shows its value without the arrow.
         */
        getEditable(): boolean;

        /**
         * Defines whether the value can be changed by the user. A read-only
        combo box shows its value without the arrow.
         */
        setEditable(editable: boolean): this;

        // property: valueState

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        getValueState(): ValueState;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        setValueState(valueState: ValueState): this;

        // property: valueStateText

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        getValueStateText(): string;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        setValueStateText(valueStateText: string): this;

        // property: width

        /**
         * Width of the field.
         */
        getWidth(): CSSSize;

        /**
         * Width of the field.
         */
        setWidth(width: CSSSize): this;

        // property: showSecondaryValues

        /**
         * Indicates whether the rows of the list show the
        <code>additionalText</code> of their item as a second value at the
        end of the row. Only <code>sap.ui.core.ListItem</code> carries that
        text; plain items are shown without one.
        
        Unlike <code>sap.m.ComboBox</code> the second value is never part
        of what the typed text is matched against - that is what
        <code>filterSecondaryValues</code> does there, and it is not
        supported here.
         */
        getShowSecondaryValues(): boolean;

        /**
         * Indicates whether the rows of the list show the
        <code>additionalText</code> of their item as a second value at the
        end of the row. Only <code>sap.ui.core.ListItem</code> carries that
        text; plain items are shown without one.
        
        Unlike <code>sap.m.ComboBox</code> the second value is never part
        of what the typed text is matched against - that is what
        <code>filterSecondaryValues</code> does there, and it is not
        supported here.
         */
        setShowSecondaryValues(showSecondaryValues: boolean): this;

        // property: pickerTitle

        /**
         * The heading over the list on a phone, where the list takes the
        whole screen and the field it belongs to is behind it. An empty
        title falls back to <code>Select</code> in the language the
        application runs in, the way <code>sap.m.ComboBox</code> does.
        
        Nothing is shown of it on a larger screen: there the list is a
        popover on the field and needs no heading to say what it is.
         */
        getPickerTitle(): string;

        /**
         * The heading over the list on a phone, where the list takes the
        whole screen and the field it belongs to is behind it. An empty
        title falls back to <code>Select</code> in the language the
        application runs in, the way <code>sap.m.ComboBox</code> does.
        
        Nothing is shown of it on a larger screen: there the list is a
        popover on the field and needs no heading to say what it is.
         */
        setPickerTitle(pickerTitle: string): this;

        // property: size

        /**
         * Touch size of the field and of the rows in the list.
         */
        getSize(): SizeMode;

        /**
         * Touch size of the field and of the rows in the list.
         */
        setSize(size: SizeMode): this;

        // property: showKeyboard

        /**
         * /**
                     * Indicates whether the keyboard in the
                     *
        {@link #getKeyboard keyboard}
         aggregation is shown in
                     * a popover below the field while the field has the focus.
                     *
                     * Without a keyboard in that aggregation the property has no effect.
                     * With one, the device does not bring up its own keyboard.
                     *
                     * On a phone it has no effect either: the list takes the whole screen
                     * there and brings a field of its own, which is typed into with the
                     * keyboard of the device.
         */
        getShowKeyboard(): boolean;

        /**
         * /**
                     * Indicates whether the keyboard in the
                     *
        {@link #getKeyboard keyboard}
         aggregation is shown in
                     * a popover below the field while the field has the focus.
                     *
                     * Without a keyboard in that aggregation the property has no effect.
                     * With one, the device does not bring up its own keyboard.
                     *
                     * On a phone it has no effect either: the list takes the whole screen
                     * there and brings a field of its own, which is typed into with the
                     * keyboard of the device.
         */
        setShowKeyboard(showKeyboard: boolean): this;

        // aggregation: items

        /**
         * The items of the combo box.
         */
        getItems(): Item[];

        /**
         * The items of the combo box.
         */
        addItem(items: Item): this;

        /**
         * The items of the combo box.
         */
        insertItem(items: Item, index: number): this;

        /**
         * The items of the combo box.
         */
        removeItem(items: number | string | Item): Item | null;

        /**
         * The items of the combo box.
         */
        removeAllItems(): Item[];

        /**
         * The items of the combo box.
         */
        indexOfItem(items: Item): number;

        /**
         * The items of the combo box.
         */
        destroyItems(): this;

        /**
         * The items of the combo box.
         */
        bindItems(bindingInfo: AggregationBindingInfo): this;

        /**
         * The items of the combo box.
         */
        unbindItems(): this;

        // aggregation: keyboard

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. While it is open the list
                     * keeps clear of it. Its Enter key closes the list and fires
                     * <code>change</code>.
         */
        getKeyboard(): KeyboardBase;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. While it is open the list
                     * keeps clear of it. Its Enter key closes the list and fires
                     * <code>change</code>.
         */
        setKeyboard(keyboard: KeyboardBase): this;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. While it is open the list
                     * keeps clear of it. Its Enter key closes the list and fires
                     * <code>change</code>.
         */
        destroyKeyboard(): this;

        // association: ariaLabelledBy

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        getAriaLabelledBy(): string[];

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        removeAllAriaLabelledBy(): string[];

        // event: change

        /**
         * Fired when the value is committed - by picking an item, by
        pressing <kbd>Enter</kbd> or when the field loses the focus.
         */
        attachChange(fn: (event: ComboBox$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value is committed - by picking an item, by
        pressing <kbd>Enter</kbd> or when the field loses the focus.
         */
        attachChange<CustomDataType extends object>(data: CustomDataType, fn: (event: ComboBox$ChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when the value is committed - by picking an item, by
        pressing <kbd>Enter</kbd> or when the field loses the focus.
         */
        detachChange(fn: (event: ComboBox$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value is committed - by picking an item, by
        pressing <kbd>Enter</kbd> or when the field loses the focus.
         */
        fireChange(parameters?: ComboBox$ChangeEventParameters): this;

        // event: selectionChange

        /**
         * Fired when the user picks an item from the list.
         */
        attachSelectionChange(fn: (event: ComboBox$SelectionChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the user picks an item from the list.
         */
        attachSelectionChange<CustomDataType extends object>(data: CustomDataType, fn: (event: ComboBox$SelectionChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when the user picks an item from the list.
         */
        detachSelectionChange(fn: (event: ComboBox$SelectionChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the user picks an item from the list.
         */
        fireSelectionChange(parameters?: ComboBox$SelectionChangeEventParameters): this;
    }

    /**
     * Interface describing the parameters of ComboBox's 'change' event.
     * Fired when the value is committed - by picking an item, by
    pressing <kbd>Enter</kbd> or when the field loses the focus.
     */
    export interface ComboBox$ChangeEventParameters {
        value?: string;
        selectedKey?: string;
        selectedItem?: Item;
    }

    /**
     * Interface describing the parameters of ComboBox's 'selectionChange' event.
     * Fired when the user picks an item from the list.
     */
    export interface ComboBox$SelectionChangeEventParameters {
        selectedItem?: Item;
        selectedKey?: string;
    }

    /**
     * Type describing the ComboBox's 'change' event.
     * Fired when the value is committed - by picking an item, by
    pressing <kbd>Enter</kbd> or when the field loses the focus.
     */
    export type ComboBox$ChangeEvent = Event<ComboBox$ChangeEventParameters>;

    /**
     * Type describing the ComboBox's 'selectionChange' event.
     * Fired when the user picks an item from the list.
     */
    export type ComboBox$SelectionChangeEvent = Event<ComboBox$SelectionChangeEventParameters>;
}
