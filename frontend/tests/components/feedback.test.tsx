import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ProductImage } from '../../src/shared/ui/ProductImage';
import { EmptyState, ErrorPanel } from '../../src/shared/ui/Feedback';
import { ApiError } from '../../src/shared/api/errors';
import { Button } from '../../src/shared/ui/Button';

describe('shared feedback', () => {
  it('replaces a failed image with an accessible fallback', () => {
    render(<ProductImage url="https://images.example.com/missing.jpg" alt="Luna Silver Ring" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText('Image unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  it('renders an actionable empty state', () => {
    render(<EmptyState action={<Button>Clear filters</Button>} />);
    expect(screen.getByRole('heading', { name: 'No matching products' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeEnabled();
  });
  it('announces server errors without HTML injection', () => {
    render(<ErrorPanel error={new ApiError('<script>alert(1)</script>', 400)} />);
    expect(screen.getByRole('alert')).toHaveTextContent('<script>alert(1)</script>');
    expect(document.querySelector('script')).toBeNull();
  });
});
