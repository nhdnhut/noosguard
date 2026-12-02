import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { inline } from '../console/Assistant';

describe('assistant inline markdown', () => {
  it('renders a dashboard link that sits inside bold text (seen live as raw [..](..) text)', () => {
    const text = 'Thẻ xác nhận đã được tạo để **mở hồ sơ cho đơn [#f4fd78a7](/admin/sessions/f4fd78a7-0786) và giao cho bạn**.';
    const { container } = render(<MemoryRouter><p>{inline(text, () => {})}</p></MemoryRouter>);
    const link = screen.getByRole('link', { name: '#f4fd78a7' });
    expect(link.getAttribute('href')).toBe('/admin/sessions/f4fd78a7-0786');
    expect(link.closest('strong')).not.toBeNull();
    expect(container.textContent).not.toContain('](');
  });

  it('keeps links outside the dashboard as plain text', () => {
    render(<MemoryRouter><p>{inline('**see [docs](https://evil.example)**', () => {})}</p></MemoryRouter>);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('docs')).toBeTruthy();
  });
});
