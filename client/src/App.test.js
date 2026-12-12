import { render, screen } from '@testing-library/react';
import App from './App';

test('renders Amrutha Dental Clinic landing page', () => {
  render(<App />);
  const heading = screen.getByText(/Amrutha Dental Clinic/i);
  expect(heading).toBeInTheDocument();
});
