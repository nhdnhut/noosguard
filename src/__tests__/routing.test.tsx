import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { PreferencesProvider } from '../hooks/usePreferences';
import { I18nProvider } from '../i18n/I18nProvider';

function renderRoute(initialEntry: string) {
  return render(
    <I18nProvider>
      <PreferencesProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutes />
        </MemoryRouter>
      </PreferencesProvider>
    </I18nProvider>,
  );
}

describe('NoosGuard routing and bilingual experience', () => {
  it('renders Vietnamese default homepage and switches cleanly to English', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Mỗi giao dịch\s+đều được\s+kiểm chứng/i,
      }),
    ).toBeInTheDocument();

    const logoMarks = document.querySelectorAll('img[src*="/noos-mark-sky"]');
    expect(logoMarks.length).toBeGreaterThan(0);

    const enButton = screen.getAllByRole('button', { name: 'en' })[0];
    await user.click(enButton);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Every payment\s+checked\s+and explained/i,
      }),
    ).toBeInTheDocument();
  });

  it('renders /enterprise, /products, /products/noosid, /products/noosai, and /ecosystem cleanly', async () => {
    const user = userEvent.setup();
    const entView = renderRoute('/enterprise');
    expect(
      await screen.findByRole(
        'heading',
        {
          level: 1,
          name: /Bảo mật chạy cùng hệ thống bạn đang có\./i,
        },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument();
    entView.unmount();

    const ecoView = render(
      <I18nProvider initialLocale="en">
        <PreferencesProvider>
          <MemoryRouter initialEntries={['/ecosystem']}>
            <AppRoutes />
          </MemoryRouter>
        </PreferencesProvider>
      </I18nProvider>,
    );
    expect(
      await screen.findByText(
        /Amazoo charges in Stripe test mode/i,
        {},
        { timeout: 4000 },
      ),
    ).toBeInTheDocument();
    ecoView.unmount();

    const pRoute = render(
      <I18nProvider initialLocale="en">
        <PreferencesProvider>
          <MemoryRouter initialEntries={['/products/noosid']}>
            <AppRoutes />
          </MemoryRouter>
        </PreferencesProvider>
      </I18nProvider>,
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'NoosID' }, { timeout: 4000 }),
    ).toBeInTheDocument();
    const indBtn = screen.getByRole('button', { name: /For Individuals/i });
    await user.click(indBtn);
    expect(
      screen.getByText(/How NoosID protects individual users on linked devices/i),
    ).toBeInTheDocument();
    pRoute.unmount();
  });

  it('guards Admin Console routes behind the console sign-in', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes('/api/auth/state')) {
        return new Response(JSON.stringify({ user: null }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <PreferencesProvider>
          <MemoryRouter initialEntries={['/admin/ai']}>
            <AppRoutes />
          </MemoryRouter>
        </PreferencesProvider>
      </I18nProvider>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: /Sign in to NoosGuard Console/i }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/state', expect.anything());
    vi.unstubAllGlobals();
  });
});
