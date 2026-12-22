// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Button } from '../../src/client/components/ui/button';
import { Badge } from '../../src/client/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../src/client/components/ui/card';
import { Input } from '../../src/client/components/ui/input';
import { ToastViewport, type ToastItem } from '../../src/client/components/ui/toast';

describe('Unified Broadcast Command Console UI Primitives', () => {
  it('renders ToastViewport with status role for info/success and alert role for errors, and calls onDismiss', () => {
    const onDismiss = vi.fn();
    const toasts: ToastItem[] = [
      { id: 't1', message: 'Draft snapshot saved', variant: 'success' },
      { id: 't2', message: 'Failed to import JSON bundle', variant: 'error' },
    ];

    render(<ToastViewport toasts={toasts} onDismiss={onDismiss} />);

    expect(screen.getByRole('status')).toHaveTextContent('Draft snapshot saved');
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to import JSON bundle');

    const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss notification' });
    expect(dismissButtons).toHaveLength(2);
    fireEvent.click(dismissButtons[0]);
    expect(onDismiss).toHaveBeenCalledWith('t1');
  });

  it('uses unified semantic theme classes on Button, Badge, Card, and Input', () => {
    render(
      <div>
        <Card data-testid="card">
          <CardHeader>
            <CardTitle>Tactical Panel</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="ally">OUR CLOCK</Badge>
            <Input aria-label="Search test" />
            <Button variant="outline">Cancel</Button>
          </CardContent>
        </Card>
      </div>
    );

    expect(screen.getByTestId('card').className).toContain('bg-panel');
    expect(screen.getByTestId('card').className).toContain('border-tactical-border');
    expect(screen.getByLabelText('Search test').className).toContain('bg-canvas');
    expect(screen.getByRole('button', { name: 'Cancel' }).className).toContain('border-tactical-border');
  });
});
