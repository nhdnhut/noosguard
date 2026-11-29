import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EnterpriseInquiryForm } from '../components/enterprise/EnterpriseInquiryForm';
import { I18nProvider } from '../i18n/I18nProvider';

describe('EnterpriseInquiryForm accessibility & validation', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('focuses the error summary on invalid submit and sends a valid inquiry to the server', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ reference: 'NG-261129-ABC123', receivedAt: '2026-11-29T08:00:00.000Z' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(
      <I18nProvider initialLocale="en">
        <EnterpriseInquiryForm />
      </I18nProvider>,
    );

    const submitBtn = screen.getByRole('button', {
      name: /Send message/i,
    });
    await user.click(submitBtn);

    const alertSummary = await screen.findByRole('alert');
    expect(alertSummary).toBeInTheDocument();
    expect(alertSummary).toHaveFocus();

    await user.type(screen.getByLabelText(/Company Name/i), 'Pacific Digital Bank');
    await user.type(screen.getByLabelText(/Business Email/i), 'cto@pacificbank.example');
    await user.selectOptions(screen.getByLabelText(/Industry/i), 'banking');
    await user.type(screen.getByLabelText(/Company Role/i), 'Chief Information Security Officer');
    await user.selectOptions(screen.getByLabelText(/Primary Deployment Requirement/i), 'api_sandbox');
    await user.click(screen.getByRole('checkbox', { name: 'NoosID' }));
    await user.type(
      screen.getByLabelText(/System Context/i),
      'Evaluating cryptographic device binding alongside our existing payment rails.',
    );

    await user.click(submitBtn);

    expect(await screen.findByText(/your message reached the team/i)).toBeInTheDocument();
    expect(screen.getByText('NG-261129-ABC123')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/public/inquiries', expect.objectContaining({ method: 'POST' }));
    const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent).toMatchObject({ companyName: 'Pacific Digital Bank', integrationInterests: ['noosid'], website: '' });
    expect(screen.getByText(/Pacific Digital Bank/i)).toBeInTheDocument();
  });
});
