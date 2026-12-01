import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUS_CLASSES = {
  active: 'text-success',
  inactive: 'text-danger',
  pending: 'text-warning',
};
export interface TableColumn {
  name: string;
  key?: string;
  sort?: boolean;

}

@Component({
  selector: 'app-dor-table',
  imports: [DatePipe, FormsModule],
  templateUrl: './dor-table.html',
  styleUrl: './dor-table.scss',
})

export class DorTable {
  @Input() list: any[] = [];
  @Input() cols: TableColumn[] = [];
  @Input() actions? = [];
  @Input() actionsLabel = 'Actions';
  @Input() selectable = true;
  @Input() bulkActions = [];
  @Input() idKey = 'id';
  @Input() addable = false;
  @Input() addLabel = 'Add item';
  @Input() loading = false;
  @Input() emptyText = 'No data';

  @Output() bulkAction = new EventEmitter();
  @Output() itemAction = new EventEmitter();
  @Output() editApply = new EventEmitter();
  @Output() editCancel = new EventEmitter();
  @Output() addApply = new EventEmitter();

  sortKey = null;
  sortDir = 'asc'; // 'asc' or 'desc'
  openRow = null;
  searchTerm = '';
  selected = new Set<any>();
  bulkOpen = false;
  statusOptions = Object.keys(STATUS_CLASSES);
  private _editRow: any = null;
  draft: any = null;
  editField: string | null = null;
  newRow: any = null;

  colKey = (col) => {
    return col.key ?? col.name;
  }

  isDate = (value) => {
    return typeof value === 'string'
      && ISO_DATE.test(value)
      && !isNaN(Date.parse(value));
  }

  statusClass = (item) => {
    if (typeof item !== 'string') return '';
    return STATUS_CLASSES[item.toLowerCase()] ?? '';
  }

  isSelected = (row) => this.selected.has(row[this.idKey]);

  toggleRow = (row) => {
    const id = row[this.idKey];
    if (this.selected.has(id)) {
      this.selected.delete(id);
    } else {
      this.selected.add(id);
    }
  }

  get selectedRows() {
    return this.list.filter(row => this.isSelected(row));
  }

  onSort = (col) => {
    const key = this.colKey(col);

    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = this.isDate(this.colSample(col)) ? 'desc' : 'asc';
    }
  }
  
  compare = (a, b) => {
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }
    
    if (this.isDate(a) && this.isDate(b)) {
      return Date.parse(a) - Date.parse(b);
    }
    
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  }

  get sortedList() {
    if (!this.sortKey) return this.filteredList;

    const key = this.sortKey;
    const dir = this.sortDir === 'asc' ? 1 : -1;

    return [...this.filteredList].sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null) return 1; 
      if (y == null) return -1;
      return this.compare(x, y) * dir;
    });
  }

  toggleMenu = (row, event) => {
    event.stopPropagation();
    this.openRow = this.openRow === row ? null : row;
  }

  selectAction = (action, row) => {
    this.itemAction.emit({ action, item: row });
    this.openRow = null;
  }

  toggleBulk = (event) => {
    event.stopPropagation();
    this.bulkOpen = !this.bulkOpen;
  }

  selectBulkAction = (action) => {
    this.bulkAction.emit({ action, items: this.selectedRows });
    this.selected.clear();
    this.bulkOpen = false;
  }

  isStatus = (value) => {
    return typeof value === 'string' && value.toLowerCase() in STATUS_CLASSES;
  }

  colSample = (col) => {
    const key = this.colKey(col);
    return this.list.find(row => row[key] != null && row[key] !== '')?.[key];
  }

  canEdit = (col) => {
    const key = this.colKey(col);
    return key !== this.idKey && !this.isDate(this.colSample(col));
  }

  inputType = (col) => {
    if (typeof this.colSample(col) === 'number') return 'number';
    if (this.isEmailCol(col)) return 'email';
    return 'text';
  }

  // ---------- validation ----------

  isEmail = (value) => {
    return typeof value === 'string' && EMAIL.test(value.trim());
  }

  // A column is an email column when most of its values are emails.
  // Checking the majority (not one sample) means a single bad record
  // can't switch the validation off for the whole column.
  isEmailCol = (col) => {
    const key = this.colKey(col);
    const values = this.list
      .map(row => row[key])
      .filter(v => v != null && String(v).trim() !== '');
    if (!values.length) return false;
    return values.filter(v => this.isEmail(v)).length > values.length / 2;
  }

  // returns an error message for a field, or null if it is valid
  fieldError = (col, value) => {
    if (String(value ?? '').trim() === '') return 'Required';
    if (this.isEmailCol(col) && !this.isEmail(value)) return 'Invalid email';
    return null;
  }

  isRowValid = (row) => {
    if (!row) return false;
    return this.cols
      .filter(col => this.canEdit(col))
      .every(col => !this.fieldError(col, row[this.colKey(col)]));
  }

  // Enter closes the field only when its value is valid
  closeField = (col) => {
    if (!this.fieldError(col, this.draft[this.colKey(col)])) {
      this.editField = null;
    }
  }

  @Input() set editRow(row) {
    this._editRow = row;
    this.draft = row ? { ...row } : null;
    this.editField = null;
  }
  get editRow() {
    return this._editRow;
  }

  applyEdit = () => {
    if (!this.isRowValid(this.draft)) return;
    this.editApply.emit(this.draft);
  }

  cancelEdit = () => {
    this.editCancel.emit();
  }

  startAdd = () => {
    const row: any = {};
    for (const col of this.cols) {
      if (!this.canEdit(col)) continue;
      const key = this.colKey(col);
      row[key] = this.isStatus(this.colSample(col)) ? this.statusOptions[0] : '';
    }
    this.newRow = row;
  }

  applyAdd = () => {
    if (!this.canApplyAdd) return;
    this.addApply.emit(this.newRow);
    this.newRow = null;
  }

  cancelAdd = () => {
    this.newRow = null;
  }

  get canApplyAdd() {
    return this.isRowValid(this.newRow);
  }

  @HostListener('document:click')
  closeMenu() {
    this.openRow = null;
    this.bulkOpen = false;
  }

  get filteredList() {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.list;

    return this.list.filter(row =>
      this.cols.some(col =>
        String(row[this.colKey(col)] ?? '').toLowerCase().includes(term)
      )
    );
  }

  get colspan() {
    return this.cols.length + (this.actions.length ? 1 : 0) + (this.selectable ? 1 : 0);
  }

  ngOnInit() {
    
  }
}
