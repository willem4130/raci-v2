# Excel Export System

A comprehensive Excel export system for RACI Matrix Pro with full TypeScript type safety, SCEX brand colors, and professional formatting.

## Features

✅ **ExcelJS Integration**: Professional Excel file generation with full feature support
✅ **SCEX Brand Colors**: Cyan (#0693e3) and Purple (#9b51e0) brand colors throughout
✅ **RACI Color Coding**: Visual color coding for R/A/C/I assignments
✅ **Multiple Worksheets**: Matrix, Metadata, Validation, Workload Analysis, and Charts
✅ **Professional Formatting**: Auto-sizing, filters, frozen headers, borders
✅ **Progress Tracking**: Real-time export progress with callbacks
✅ **Type Safety**: Full TypeScript integration with comprehensive type definitions
✅ **Error Handling**: Robust error handling with meaningful error messages
✅ **Comprehensive Testing**: 30+ unit tests covering all functionality

## Usage

### Basic Usage

```tsx
import { ExcelExportButton } from './components/export/excel-export-button';

function ProjectPage({ projectId }) {
  return (
    <div>
      <ExcelExportButton
        matrixId={projectId}
        projectName="My RACI Project"
        onExportComplete={(result) => {
          console.log('Export completed:', result.fileName);
        }}
        onExportError={(error) => {
          console.error('Export failed:', error);
        }}
      />
    </div>
  );
}
```

### Advanced Usage with Options

```tsx
import { ExcelExportButton } from './components/export/excel-export-button';

const customOptions = {
  includeMetadata: true,
  includeValidation: true,
  includeWorkload: true,
  includeCharts: true,
  useBrandColors: true,
  enableFilters: true,
  autoFitColumns: true,
  freezeHeaders: true,
  fileName: 'custom-export-name',
};

function AdvancedExportExample({ projectId }) {
  return (
    <ExcelExportButton
      matrixId={projectId}
      projectName="Advanced RACI Project"
      options={customOptions}
      variant="primary"
      size="lg"
      showAdvancedOptions={true}
      onExportComplete={(result) => {
        // Handle successful export
        window.open(result.downloadUrl, '_blank');
      }}
      onExportError={(error) => {
        // Handle export error
        alert(`Export failed: ${error}`);
      }}
    />
  );
}
```

### Programmatic Export

```tsx
import { exportToExcel } from './lib/export/excel-exporter';
import { ExportMatrixData, ExportOptions } from './types/export';

async function programmaticExport(data: ExportMatrixData) {
  const options: ExportOptions = {
    format: 'xlsx',
    includeMetadata: true,
    includeValidation: true,
    useBrandColors: true,
    enableFilters: true,
  };

  try {
    const buffer = await exportToExcel(
      data,
      options,
      'export-id-123',
      (progress) => {
        console.log(`Progress: ${progress.progress}% - ${progress.currentStep}`);
      }
    );

    // Save or download the buffer
    const blob = new Blob([buffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'raci-matrix.xlsx';
    a.click();
  } catch (error) {
    console.error('Export failed:', error);
  }
}
```

## API Reference

### ExcelExportButton Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `matrixId` | `string` | - | Required. Matrix ID to export |
| `projectName` | `string` | `'RACI Matrix'` | Project name for display |
| `options` | `Partial<ExportOptions>` | `{}` | Export configuration options |
| `variant` | `'primary' \| 'secondary' \| 'outline'` | `'primary'` | Button style variant |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Button size |
| `className` | `string` | `''` | Additional CSS classes |
| `disabled` | `boolean` | `false` | Whether button is disabled |
| `onExportComplete` | `(result: ExportResult) => void` | - | Success callback |
| `onExportError` | `(error: string) => void` | - | Error callback |
| `showAdvancedOptions` | `boolean` | `false` | Show advanced options panel |

### Export Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `format` | `'xlsx'` | `'xlsx'` | Export format (currently only XLSX) |
| `includeMetadata` | `boolean` | `true` | Include project metadata sheet |
| `includeValidation` | `boolean` | `true` | Include validation results sheet |
| `includeWorkload` | `boolean` | `true` | Include workload analysis sheet |
| `useBrandColors` | `boolean` | `true` | Use SCEX brand colors |
| `enableFilters` | `boolean` | `true` | Enable Excel AutoFilter |
| `autoFitColumns` | `boolean` | `true` | Auto-fit column widths |
| `freezeHeaders` | `boolean` | `true` | Freeze header rows |
| `includeCharts` | `boolean` | `false` | Include charts and analytics |
| `fileName` | `string` | - | Custom filename (without extension) |
| `password` | `string` | - | Password protect the file |

## File Structure

```
lib/export/
├── excel-exporter.ts        # Main Excel export logic
├── excel-styles.ts          # SCEX brand styling configuration
└── excel-exporter.test.ts   # Comprehensive test suite

server/api/routers/
└── export.ts                # tRPC export endpoints

components/export/
├── excel-export-button.tsx  # React export component
└── README.md                # This documentation

types/
└── export.ts                # TypeScript type definitions
```

## Generated Excel Structure

### Main RACI Matrix Sheet
- **Headers**: SCEX Cyan color (#0693e3)
- **Sub-headers**: SCEX Purple color (#9b51e0)
- **RACI Cells**: Color-coded by role (R=Red, A=Green, C=Orange, I=Blue)
- **Features**: Frozen headers, filters, auto-sized columns

### Project Metadata Sheet
- Project information and statistics
- Creation dates, status, completion percentage
- Professional formatting with SCEX colors

### Validation Results Sheet
- Matrix validation issues and warnings
- Color-coded by severity (Error=Red, Warning=Orange)
- Actionable issue descriptions

### Workload Analysis Sheet
- Stakeholder workload distribution
- RACI role counts per stakeholder
- Overallocation indicators

### Charts & Analytics Sheet (Optional)
- Task status distribution
- RACI role distribution
- Visual charts and graphs

## Error Handling

The system provides comprehensive error handling:

- **Validation Errors**: Invalid data structure
- **Generation Errors**: Excel file creation issues
- **Network Errors**: API communication problems
- **Permission Errors**: Access control issues

All errors include:
- Error type classification
- Descriptive error messages
- Timestamp and context information
- Export ID for tracking

## Performance

- **Large Datasets**: Efficiently handles 1000+ tasks and stakeholders
- **Memory Usage**: Optimized for minimal memory footprint
- **Progress Tracking**: Real-time progress updates
- **File Size**: Compressed Excel format for smaller downloads

## Testing

The system includes comprehensive test coverage:

- **Unit Tests**: 30+ tests covering all components
- **Type Safety**: Full TypeScript compile-time validation
- **Error Scenarios**: Edge cases and error conditions
- **Integration**: End-to-end export workflow testing

Run tests with:
```bash
npm run test:unit -- --testPathPatterns=excel-exporter
```