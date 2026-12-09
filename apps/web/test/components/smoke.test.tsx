import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

function SmokeComponent() {
  const [expanded, setExpanded] = useState(false);

  return (
    <section>
      <h1>Component test environment</h1>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        Toggle details
      </button>
      {expanded && <p>Rendered interaction works.</p>}
    </section>
  );
}

test('renders React in jsdom and supports accessible queries and user interactions', async () => {
  const user = userEvent.setup();
  render(<SmokeComponent />);

  expect(screen.getByRole('heading', { name: 'Component test environment' })).toBeInTheDocument();
  const toggle = screen.getByRole('button', { name: 'Toggle details' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await user.click(toggle);

  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Rendered interaction works.')).toBeInTheDocument();
});
