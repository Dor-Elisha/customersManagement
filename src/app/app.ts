import { Component, inject, signal } from '@angular/core';
import { Header } from './components/header/header';
import { DorTable } from './components/dor-table/dor-table'
import { CustomersService } from './services/customers'

@Component({
  selector: 'app-root',
  imports: [Header, DorTable],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})

export class App {
  private customersService = inject(CustomersService);
  
  customers = this.customersService.customers;
  loading = this.customersService.loading;
  error = this.customersService.error;
  editingCustomer = signal<any>(null);

  retry = () => this.customersService.load();

  onItemAction = (event) => {
    switch (event.action) {
      case 'edit':
        this.editCustomer(event.item);
        break;
      case 'delete':
        this.deleteCustomers([event.item]);
        break;
    }
  }

  onBulkAction = (event) => {
    switch (event.action) {
      case 'delete':
        this.deleteCustomers(event.items);
        break;
    }
  }

  editCustomer = (customer) => {
    this.editingCustomer.set(customer);
  }

  onEditApply = (updated) => {
    this.customersService.updateCustomer(updated);
    this.editingCustomer.set(null);
  }

  onAddApply = (data) => {
    this.customersService.addCustomer(data);
  }

  deleteCustomers = (customers) => {
    const message = customers.length === 1
      ? `Delete ${customers[0].name}?`
      : `Delete ${customers.length} customers?`;

    if (!confirm(message)) return;

    this.customersService.deleteCustomers(customers.map(c => c.id));

    if (customers.includes(this.editingCustomer())) {
      this.editingCustomer.set(null);
    }
  }
}
