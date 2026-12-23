import type { PortfolioCategory } from '@/lib/supabase';

export type PortfolioCategoryGroup = {
  slug: string;
  label: string;
  categoryIds: string[];
};

function normalizeCategoryName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getCategorySlug(category: PortfolioCategory): string {
  const name = normalizeCategoryName(`${category.name} ${category.display_name}`);
  if (/event|festival|celebra|celebracion|evento|esdeveniment/.test(name)) return 'events';
  if (/portrait|retrat/.test(name)) return 'portrait';
  if (/editorial/.test(name)) return 'editorial';
  if (/architect|arquitect/.test(name)) return 'architecture';
  if (/sport|deport|esport/.test(name)) return 'sports';

  return normalizeCategoryName(category.name)
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function groupPortfolioCategories(
  categories: PortfolioCategory[],
  eventsLabel: string,
): PortfolioCategoryGroup[] {
  const groups = new Map<string, PortfolioCategoryGroup>();

  for (const category of categories) {
    const slug = getCategorySlug(category);
    const group = groups.get(slug);
    if (group) {
      group.categoryIds.push(category.id);
      continue;
    }

    groups.set(slug, {
      slug,
      label: slug === 'events' ? eventsLabel : category.display_name,
      categoryIds: [category.id],
    });
  }

  return Array.from(groups.values());
}

export function findPortfolioCategoryGroup(
  groups: PortfolioCategoryGroup[],
  selection: string | null,
): PortfolioCategoryGroup | undefined {
  if (!selection) return undefined;
  return groups.find(group => group.slug === selection || group.categoryIds.includes(selection));
}

export function getVisiblePortfolioCategorySlugs(selection: string): string[] {
  switch (selection) {
    case 'events':
      return ['events', 'portrait', 'editorial'];
    case 'editorial':
      return ['editorial', 'portrait', 'events'];
    case 'portrait':
      return ['portrait', 'editorial', 'events'];
    case 'architecture':
    case 'sports':
      return [selection];
    default:
      return [selection];
  }
}
