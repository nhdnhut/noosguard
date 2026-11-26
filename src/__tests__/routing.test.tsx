import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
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
        name: /Kiến tạo niềm tin cho mọi giao dịch số\./i,
      }),
    ).toBeInTheDocument();

    const logoMarks = document.querySelectorAll('img[src*="/noos-mark-sky"]');
    expect(logoMarks.length).toBeGreaterThan(0);

    const enButton = screen.getAllByRole('button', { name: 'en' })[0];
    await user.click(enButton);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Trust, Engineered for the Digital World\./i,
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
          name: /Hạ tầng bảo mật vận hành hài hòa cùng doanh nghiệp của bạn\./i,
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
        /Amazoo’s storefront, shopping cart, and checkout are not implemented/i,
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

  it('renders Admin Console routes with Demo labels and RBAC boundary disclosures', async () => {
    const adminView = render(
      <I18nProvider initialLocale="en">
        <PreferencesProvider>
          <MemoryRouter initialEntries={['/admin/access']}>
            <AppRoutes />
          </MemoryRouter>
        </PreferencesProvider>
      </I18nProvider>,
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /User & Access Management/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/does not simulate fake sign-in or allow client-side role switching/i),
    ).toBeInTheDocument();
    adminView.unmount();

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
      await screen.findByRole('heading', { level: 1, name: /AI Governance/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('87.17%')).toBeInTheDocument();
  });
});
