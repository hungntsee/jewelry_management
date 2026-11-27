import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PriceRangeSlider } from '../../src/features/products/components/PriceRangeSlider';

const minimumSlider = () => screen.getByRole('slider', { name: 'Minimum price slider' });
const maximumSlider = () => screen.getByRole('slider', { name: 'Maximum price slider' });

describe('price range slider', () => {
  it('keeps an untouched range optional', () => {
    const onChange = vi.fn();
    render(<PriceRangeSlider currency="USD" minimum="" maximum="" onChange={onChange} />);
    expect(minimumSlider()).toHaveAttribute('aria-valuetext', '$0.00');
    expect(maximumSlider()).toHaveAttribute('aria-valuetext', 'No maximum');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('changes only the bound being dragged', () => {
    const onChange = vi.fn();
    render(<PriceRangeSlider currency="USD" minimum="" maximum="" onChange={onChange} />);
    fireEvent.change(minimumSlider(), { target: { value: '250' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('minPrice', '250.00');
  });

  it('prevents the minimum from crossing an exact maximum', () => {
    const onChange = vi.fn();
    render(<PriceRangeSlider currency="USD" minimum="" maximum="105.25" onChange={onChange} />);
    fireEvent.change(minimumSlider(), { target: { value: '800' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('minPrice', '105.25');
  });

  it('preserves exact cents when the maximum reaches the minimum', () => {
    const onChange = vi.fn();
    render(<PriceRangeSlider currency="USD" minimum="35.55" maximum="" onChange={onChange} />);
    fireEvent.change(maximumSlider(), { target: { value: '0' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('maxPrice', '35.55');
  });

  it('clears the upper bound at the end of the scale', () => {
    const onChange = vi.fn();
    render(<PriceRangeSlider currency="USD" minimum="" maximum="500" onChange={onChange} />);
    fireEvent.change(maximumSlider(), { target: { value: '1000' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('maxPrice', '');
  });

  it('displays large exact values without changing the manual input', () => {
    const onChange = vi.fn();
    render(
      <PriceRangeSlider
        currency="USD"
        minimum="99999999999999.99"
        maximum=""
        onChange={onChange}
      />,
    );
    expect(minimumSlider()).toHaveAttribute('aria-valuetext', '$99,999,999,999,999.99');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows cleared range values', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <PriceRangeSlider currency="USD" minimum="90" maximum="100" onChange={onChange} />,
    );
    rerender(<PriceRangeSlider currency="USD" minimum="" maximum="" onChange={onChange} />);
    expect(minimumSlider()).toHaveValue('0');
    expect(maximumSlider()).toHaveValue('1000');
    expect(minimumSlider()).toHaveAttribute('aria-valuetext', '$0.00');
    expect(maximumSlider()).toHaveAttribute('aria-valuetext', 'No maximum');
  });
});
