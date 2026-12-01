import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';

const DELETED_KEY = 'customers.deleted';
const EDITS_KEY = 'customers.edits';
const ADDED_KEY = 'customers.added';

@Injectable({ providedIn: 'root' })


export class CustomersService {
    customers = signal<any>([] as any);
    loading = signal(false);
    error = signal<string | null>(null);

    constructor(private http: HttpClient) {
        this.load();
    }

    load = () => {
        this.loading.set(true);
        this.error.set(null);

        this.http.get('customers.json')
            .pipe(map(data => this.applyLocalChanges(data)))
            .subscribe({
                next: data => {
                    this.customers.set(data);
                    this.loading.set(false);
                },
                error: err => {
                    console.error('Failed to load customers', err);
                    this.error.set('Could not load customers. Please try again.');
                    this.loading.set(false);
                },
            });
    }

    private read = (key, fallback) => {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        try {
            return JSON.parse(raw);
        } catch {
            return fallback;
        }
    }

    private write = (key, value) => {
        localStorage.setItem(key, JSON.stringify(value));
    }

    // first load
    private applyLocalChanges = (list) => {
        const added = this.read(ADDED_KEY, []);
        const deleted = this.read(DELETED_KEY, []);
        const edits = this.read(EDITS_KEY, {});

        return [...added, ...list]
        .filter(c => !deleted.includes(c.id))
        .map(c => edits[c.id] ? { ...c, ...edits[c.id] } : c);
    }

    // new id = highest id among current customers AND deleted ids, plus 1
    private nextId = () => {
        const ids = [
            ...this.customers().map(c => c.id),
            ...this.read(DELETED_KEY, []),
        ];
        return ids.length ? Math.max(...ids) + 1 : 1;
    }

    addCustomer = (data) => {
        const customer = {
            ...data,
            id: this.nextId(),
            createdAt: new Date().toISOString(),
        };

        const added = this.read(ADDED_KEY, []);
        this.write(ADDED_KEY, [customer, ...added]);

        this.customers.update(list => [customer, ...list]);
    }

    updateCustomer = (updated) => {
        const old = this.customers().find(c => c.id === updated.id);

        const changes = {};
        for (const key in updated) {
            if (updated[key] !== old?.[key]) {
                changes[key] = updated[key];
            }
        }

        if (Object.keys(changes).length) {
            const edits = this.read(EDITS_KEY, {});
            edits[updated.id] = { ...edits[updated.id], ...changes };
            this.write(EDITS_KEY, edits);
        }

        this.customers.update(list =>
            list.map(c => c.id === updated.id ? updated : c)
        );
    }

    deleteCustomers = (ids) => {
        const deleted = this.read(DELETED_KEY, []);
        this.write(DELETED_KEY, [...new Set([...deleted, ...ids])]);

        const edits = this.read(EDITS_KEY, {});
        ids.forEach(id => delete edits[id]);
        this.write(EDITS_KEY, edits);

        this.customers.update(list =>
            list.filter(c => !ids.includes(c.id))
        );
    }
}