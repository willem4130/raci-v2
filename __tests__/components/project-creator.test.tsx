/**
 * ProjectCreator Component Tests
 * Tests the project creation workflow with template selection
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { jest } from '@jest/globals';
import '@testing-library/jest-dom';
import ProjectCreator from '../../components/projects/project-creator';
import { trpc } from '../../lib/trpc/client';

// Mock Next.js router
const mockPush = jest.fn();
const mockRefresh = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

// Mock tRPC client
jest.mock('../../lib/trpc/client', () => ({
  trpc: {
    templates: {
      getTemplateGallery: {
        useQuery: jest.fn(),
      },
    },
    project: {
      createFromTemplate: {
        useMutation: jest.fn(),
      },
    },
  },
}));

const mockTrpc = trpc as jest.Mocked<typeof trpc>;

describe('ProjectCreator Component', () => {
  let queryClient: QueryClient;
  const mockOnClose = jest.fn();

  const mockTemplates = [
    {
      id: 'template-1',
      name: 'Software Development',
      description: 'Complete software development process',
      category: 'IT',
      usageCount: 150,
      rating: 4.5,
      isBuiltIn: true,
    },
    {
      id: 'template-2',
      name: 'Marketing Campaign',
      description: 'Marketing campaign planning and execution',
      category: 'Marketing',
      usageCount: 89,
      rating: 4.2,
      isBuiltIn: true,
    },
  ];

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    
    jest.clearAllMocks();
  });

  const renderComponent = (isOpen = true) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <ProjectCreator isOpen={isOpen} onClose={mockOnClose} />
      </QueryClientProvider>
    );
  };

  describe('Template Selection Step', () => {
    beforeEach(() => {
      mockTrpc.templates.getTemplateGallery.useQuery.mockReturnValue({
        data: {
          templates: mockTemplates,
          pagination: {
            total: 2,
            page: 1,
            limit: 20,
            hasNext: false,
            hasPrev: false,
          },
        },
        isLoading: false,
        error: null,
      } as any);

      mockTrpc.project.createFromTemplate.useMutation.mockReturnValue({
        mutate: jest.fn(),
        isLoading: false,
        error: null,
      } as any);
    });

    it('should render template selection step initially', () => {
      renderComponent();

      expect(screen.getByText('Choose a Template')).toBeInTheDocument();
      expect(screen.getByText('Software Development')).toBeInTheDocument();
      expect(screen.getByText('Marketing Campaign')).toBeInTheDocument();
    });

    it('should show loading state while fetching templates', () => {
      mockTrpc.templates.getTemplateGallery.useQuery.mockReturnValue({
        data: undefined,
        isLoading: true,
        error: null,
      } as any);

      renderComponent();

      expect(screen.getByText('Loading templates...')).toBeInTheDocument();
    });

    it('should handle template selection', () => {
      renderComponent();

      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      expect(screen.getByText('Project Details')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Software Development Project')).toBeInTheDocument();
    });

    it('should display template information correctly', () => {
      renderComponent();

      expect(screen.getByText('150 uses')).toBeInTheDocument();
      expect(screen.getByText('4.5')).toBeInTheDocument();
      expect(screen.getByText('Complete software development process')).toBeInTheDocument();
    });
  });

  describe('Project Details Step', () => {
    beforeEach(() => {
      mockTrpc.templates.getTemplateGallery.useQuery.mockReturnValue({
        data: { templates: mockTemplates, pagination: {} },
        isLoading: false,
        error: null,
      } as any);

      const mockMutate = jest.fn();
      mockTrpc.project.createFromTemplate.useMutation.mockReturnValue({
        mutate: mockMutate,
        isLoading: false,
        error: null,
      } as any);
    });

    it('should show project details form after template selection', () => {
      renderComponent();

      // Select template first
      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      // Check project details form
      expect(screen.getByLabelText(/project name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/project description/i)).toBeInTheDocument();
      expect(screen.getByText('Create Project')).toBeInTheDocument();
    });

    it('should validate required fields', () => {
      renderComponent();

      // Select template
      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      // Clear project name
      const nameInput = screen.getByLabelText(/project name/i);
      fireEvent.change(nameInput, { target: { value: '' } });

      // Try to create project
      const createButton = screen.getByText('Create Project');
      fireEvent.click(createButton);

      // Should not call mutation with empty name
      const mockMutate = mockTrpc.project.createFromTemplate.useMutation().mutate;
      expect(mockMutate).not.toHaveBeenCalled();
    });

    it('should create project with valid data', async () => {
      const mockMutate = jest.fn();
      mockTrpc.project.createFromTemplate.useMutation.mockReturnValue({
        mutate: mockMutate,
        isLoading: false,
        error: null,
      } as any);

      renderComponent();

      // Select template
      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      // Fill form
      const nameInput = screen.getByLabelText(/project name/i);
      const descriptionInput = screen.getByLabelText(/project description/i);
      
      fireEvent.change(nameInput, { target: { value: 'My Custom Project' } });
      fireEvent.change(descriptionInput, { target: { value: 'Custom description' } });

      // Create project
      const createButton = screen.getByText('Create Project');
      fireEvent.click(createButton);

      expect(mockMutate).toHaveBeenCalledWith({
        templateId: 'template-1',
        name: 'My Custom Project',
        description: 'Custom description',
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle template loading error', () => {
      mockTrpc.templates.getTemplateGallery.useQuery.mockReturnValue({
        data: undefined,
        isLoading: false,
        error: new Error('Failed to load templates'),
      } as any);

      renderComponent();

      expect(screen.getByText(/error loading templates/i)).toBeInTheDocument();
    });

    it('should handle project creation error', async () => {
      const mockMutate = jest.fn();
      mockTrpc.project.createFromTemplate.useMutation.mockReturnValue({
        mutate: mockMutate,
        isLoading: false,
        error: new Error('Failed to create project'),
      } as any);

      renderComponent();

      // Select template
      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      expect(screen.getByText(/failed to create project/i)).toBeInTheDocument();
    });
  });

  describe('Navigation and State Management', () => {
    it('should go back to template selection', () => {
      renderComponent();

      // Go to details step
      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      // Go back
      const backButton = screen.getByText('← Back to Templates');
      fireEvent.click(backButton);

      expect(screen.getByText('Choose a Template')).toBeInTheDocument();
    });

    it('should close modal', () => {
      renderComponent();

      const closeButton = screen.getByText('Cancel');
      fireEvent.click(closeButton);

      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should not render when closed', () => {
      renderComponent(false);

      expect(screen.queryByText('Choose a Template')).not.toBeInTheDocument();
    });
  });

  describe('Success Flow', () => {
    it('should handle successful project creation', async () => {
      const mockMutate = jest.fn((data: any, options: any) => {
        // Simulate successful mutation
        options.onSuccess({
          project: {
            id: 'new-project-id',
            name: data.name,
          },
        });
      });

      mockTrpc.project.createFromTemplate.useMutation.mockReturnValue({
        mutate: mockMutate,
        isLoading: false,
        error: null,
      } as any);

      renderComponent();

      // Complete the flow
      const templateCard = screen.getByText('Software Development').closest('div');
      fireEvent.click(templateCard!);

      const createButton = screen.getByText('Create Project');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(mockOnClose).toHaveBeenCalled();
        expect(mockPush).toHaveBeenCalledWith('/projects/new-project-id');
        expect(mockRefresh).toHaveBeenCalled();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      renderComponent();

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByLabelText(/close/i)).toBeInTheDocument();
    });

    it('should support keyboard navigation', () => {
      renderComponent();

      const templateCard = screen.getByText('Software Development').closest('button');
      expect(templateCard).toBeInTheDocument();
      
      // Should be focusable
      templateCard?.focus();
      expect(templateCard).toHaveFocus();
    });
  });
});