import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { EnterpriseInquiryForm } from '../components/enterprise/EnterpriseInquiryForm';
import { I18nProvider } from '../i18n/I18nProvider';

describe('EnterpriseInquiryForm accessibility & validation', () => {
  it('focuses accessible error summary on invalid submit and produces transparent demo receipt on valid submit', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLocale="en">
        <EnterpriseInquiryForm />
      </I18nProvider>,
    );

    const submitBtn = screen.getByRole('button', {
      name: /Generate Consultation Summary \(Demo\)/i,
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

    expect(
      await screen.findByText(/Consultation Payload Validated \(Demonstration Mode\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/NOT TRANSMITTED TO SERVER/i)).toBeInTheDocument();
    expect(screen.getByText(/Pacific Digital Bank/i)).toBeInTheDocument();
  });
});
