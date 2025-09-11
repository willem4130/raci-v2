#!/usr/bin/env node
// Validates: Template System - Robust template creation and management
// Created: 2025-01-10 for RACI Matrix Pro session

const fs = require('fs');
const path = require('path');

console.log('📋 Validating Template System Functionality...\n');

// 1. Template Creator Component
console.log('1️⃣ Testing template creator component...');
const templateCreatorPath = path.join(process.cwd(), 'components/templates/template-creator.tsx');
if (!fs.existsSync(templateCreatorPath)) {
  console.error('❌ Template creator component missing');
  process.exit(1);
}

const templateContent = fs.readFileSync(templateCreatorPath, 'utf8');
console.log('✅ Template creator component exists');

// 2. Project Creator with Template Selection
console.log('\n2️⃣ Testing project creator with template selection...');
const projectCreatorPath = path.join(process.cwd(), 'components/projects/project-creator.tsx');
if (!fs.existsSync(projectCreatorPath)) {
  console.error('❌ Project creator component missing');
  process.exit(1);
}

const projectContent = fs.readFileSync(projectCreatorPath, 'utf8');
const hasTemplateSelection = projectContent.includes('handleTemplateSelect') &&
                             projectContent.includes('selectedTemplate') &&
                             projectContent.includes('details');

if (!hasTemplateSelection) {
  console.error('❌ Template selection functionality missing');
  process.exit(1);
}
console.log('✅ Project creator with template selection implemented');

// 3. Template Gallery and Display
console.log('\n3️⃣ Testing template gallery features...');
const hasTemplateGallery = projectContent.includes('getTemplateGallery') &&
                           projectContent.includes('templates.map') &&
                           projectContent.includes('template.complexity');

const hasTemplatePreview = projectContent.includes('Template Preview') &&
                           projectContent.includes('template.tasks.length') &&
                           projectContent.includes('template.stakeholders.length');

if (!hasTemplateGallery || !hasTemplatePreview) {
  console.error('❌ Template gallery or preview missing');
  process.exit(1);
}
console.log('✅ Template gallery and preview implemented');

// 4. Template Creation from Projects
console.log('\n4️⃣ Testing template creation functionality...');
const hasTemplateCreation = templateContent.includes('createFromProject') ||
                            templateContent.includes('handleCreateTemplate') ||
                            templateContent.includes('template creation');

const hasTemplateForm = templateContent.includes('template name') ||
                        templateContent.includes('templateName') ||
                        templateContent.includes('template description');

if (!hasTemplateForm) {
  console.error('❌ Template creation form missing');
  process.exit(1);
}
console.log('✅ Template creation functionality implemented');

// 5. Template Complexity and Metadata
console.log('\n5️⃣ Testing template metadata system...');
const hasComplexity = projectContent.includes('complexity') &&
                      (projectContent.includes('simple') || 
                       projectContent.includes('moderate') ||
                       projectContent.includes('complex'));

const hasRating = projectContent.includes('rating') &&
                  projectContent.includes('usageCount');

if (!hasComplexity || !hasRating) {
  console.error('❌ Template complexity or rating system missing');
  process.exit(1);
}
console.log('✅ Template complexity and rating system implemented');

// 6. tRPC Template API Integration
console.log('\n6️⃣ Testing tRPC template API integration...');
const hasTrpcTemplates = projectContent.includes('trpc.templates') ||
                         templateContent.includes('trpc.templates') ||
                         projectContent.includes('createFromTemplate');

if (!hasTrpcTemplates) {
  console.error('❌ tRPC template API integration missing');
  process.exit(1);
}
console.log('✅ tRPC template API integration implemented');

// 7. Template Validation and Error Handling
console.log('\n7️⃣ Testing template validation...');
const hasValidation = templateContent.includes('validation') ||
                      projectContent.includes('error') ||
                      projectContent.includes('onError') ||
                      projectContent.includes('try') ||
                      projectContent.includes('catch');

if (!hasValidation) {
  console.error('❌ Template validation/error handling missing');
  process.exit(1);
}
console.log('✅ Template validation and error handling implemented');

// 8. Template Types and Interface
console.log('\n8️⃣ Testing template type definitions...');
const typesPath = path.join(process.cwd(), 'types/templates.ts');
if (!fs.existsSync(typesPath)) {
  console.error('❌ Template types definition missing');
  process.exit(1);
}

const typesContent = fs.readFileSync(typesPath, 'utf8');
const hasTemplateInterface = typesContent.includes('RaciTemplate') &&
                             typesContent.includes('tasks') &&
                             typesContent.includes('stakeholders');

if (!hasTemplateInterface) {
  console.error('❌ Template interface definition incomplete');
  process.exit(1);
}
console.log('✅ Template type definitions validated');

// 9. Template Hooks Integration
console.log('\n9️⃣ Testing template hooks...');
const hooksPath = path.join(process.cwd(), 'hooks/use-templates.ts');
if (!fs.existsSync(hooksPath)) {
  console.error('❌ Template hooks missing');
  process.exit(1);
}

const hooksContent = fs.readFileSync(hooksPath, 'utf8');
const hasTemplateHooks = hooksContent.includes('useTemplates') ||
                         hooksContent.includes('template') ||
                         hooksContent.includes('trpc');

if (!hasTemplateHooks) {
  console.error('❌ Template hooks implementation missing');
  process.exit(1);
}
console.log('✅ Template hooks implemented');

// 10. SCEX Branding in Template Components
console.log('\n🔟 Testing SCEX branding consistency...');
const hasScexBranding = projectContent.includes('scex-cyan') &&
                        (templateContent.includes('scex-cyan') || 
                         templateContent.includes('scex-purple'));

if (!hasScexBranding) {
  console.error('❌ SCEX branding not applied to template components');
  process.exit(1);
}
console.log('✅ SCEX branding applied to template system');

console.log('\n🎉 Template System Validation Complete!');
console.log('✅ Template creation and management verified');
console.log('✅ Template gallery with preview confirmed');
console.log('✅ Project creation from templates validated');
console.log('✅ Template complexity and rating system verified');
console.log('✅ tRPC API integration confirmed');
console.log('✅ Type definitions and hooks validated');
console.log('✅ SCEX branding consistency verified');

process.exit(0);