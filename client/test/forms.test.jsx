import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Account from '../src/pages/Account.jsx';
import { toast } from '../src/toast.js';

afterEach(cleanup);

describe('registration form', () => {
  it('shows regex errors and focuses the first bad field without calling the server', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<Account user={null} setUser={() => {}} />);
    fireEvent.click(screen.getByText('New here? Register'));
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getAllByRole('alert')).toHaveLength(4);
    expect(document.activeElement.name).toBe('name');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('toast', () => {
  it('writes user text as text, never as HTML', () => {
    toast('<img src=x onerror=alert(1)>');
    const node = document.querySelector('.toast');
    expect(node.querySelector('img')).toBeNull();
    expect(node.textContent).toContain('<img');
  });
});
