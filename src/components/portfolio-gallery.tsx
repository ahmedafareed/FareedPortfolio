'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { PortfolioService, type PortfolioImageWithCategory } from '@/lib/supabase';
import { useLocale } from '@/components/locale-provider';
import {
  findPortfolioCategoryGroup,
  getVisiblePortfolioCategorySlugs,
  groupPortfolioCategories,
  type PortfolioCategoryGroup,
} from '@/lib/portfolio-categories';

type FullImage = PortfolioImageWithCategory & { width: number; height: number };

export default function PortfolioGallery() {
  const { locale, dictionary } = useLocale();
  const site = 'commercial';
  const [categories, setCategories] = useState<PortfolioCategoryGroup[]>([]);
  const [selectionSlug, setSelectionSlug] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | 'All'>('All');
  const [images, setImages] = useState<FullImage[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<FullImage | null>(null);

  const load = async () => {
    const [rawCats, rawImgs] = await Promise.all([
      PortfolioService.getCategories(site),
      PortfolioService.getImages(undefined, site),
    ]);
    const [cats, imgs] = await Promise.all([
      PortfolioService.localizeRecords(rawCats, site, locale, 'category', ['name', 'display_name', 'description']),
      PortfolioService.localizeRecords(rawImgs, site, locale, 'image', ['title', 'description', 'alt_text']),
    ]);
    const categoryGroups = groupPortfolioCategories(cats, dictionary.genre.events);
    setCategories(categoryGroups);
    const urlSelection = new URLSearchParams(window.location.search).get('category');
    const storedSelection = window.sessionStorage.getItem('commercial-genre');
    const selection = findPortfolioCategoryGroup(categoryGroups, urlSelection || storedSelection);
    setSelectionSlug(selection?.slug || '');
    setImages((imgs || []).map(i => ({
      ...i,
      width: i.width || getFallbackDimensions(i.aspect_ratio).width,
      height: i.height || getFallbackDimensions(i.aspect_ratio).height,
    })) as FullImage[]);
  };

  useEffect(() => { load(); }, [locale, dictionary]);

  const sortByUploadDate = (a: FullImage, b: FullImage) => {
    const portraitDifference = Number(a.aspect_ratio === 'portrait') - Number(b.aspect_ratio === 'portrait');
    if (portraitDifference) return portraitDifference;
    const dateDifference = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    return dateDifference || b.sort_order - a.sort_order || b.id.localeCompare(a.id);
  };
  const selectedGroup = findPortfolioCategoryGroup(categories, selectionSlug);
  const visibleCategorySlugs = selectionSlug
    ? getVisiblePortfolioCategorySlugs(selectionSlug)
    : categories.map(category => category.slug);
  const visibleCategories = selectionSlug
    ? visibleCategorySlugs
        .map(slug => categories.find(category => category.slug === slug))
        .filter((category): category is PortfolioCategoryGroup => Boolean(category))
    : categories;
  const activeGroup = activeCategory === 'All'
    ? selectedGroup
    : findPortfolioCategoryGroup(categories, activeCategory);
  const filtered = (activeGroup
    ? images.filter(image => image.category_id && activeGroup.categoryIds.includes(image.category_id))
    : images)
    .slice()
    .sort(sortByUploadDate);
  const isEditorialCategory =
    activeGroup?.slug === 'editorial';
  const editorialStories = isEditorialCategory
    ? Array.from(
        filtered.reduce((stories, image) => {
          const label = getEditorialStoryLabel(image.title);
          const imagesForLabel = stories.get(label) || [];
          imagesForLabel.push(image);
          stories.set(label, imagesForLabel);
          return stories;
        }, new Map<string, FullImage[]>()),
      )
    : [];
  const renderImageGroups = (groupImages: FullImage[], gapClass: string) => {
    const landscapeImages = groupImages.filter(image => image.aspect_ratio !== 'portrait');
    const portraitImages = groupImages.filter(image => image.aspect_ratio === 'portrait');
    const gridClass = `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-start ${gapClass}`;

    return (
      <>
        {landscapeImages.length > 0 && (
          <div className={gridClass}>
            {landscapeImages.map(image => (
              <PortfolioImageCard key={image.id} image={image} onClick={openLightbox} />
            ))}
          </div>
        )}
        {portraitImages.length > 0 && (
          <div className={cn(gridClass, landscapeImages.length > 0 && 'mt-2 sm:mt-3 lg:mt-4')}>
            {portraitImages.map(image => (
              <PortfolioImageCard key={image.id} image={image} onClick={openLightbox} />
            ))}
          </div>
        )}
      </>
    );
  };

  const openLightbox = (image: FullImage) => {
    setSelectedImage(image);
    setLightboxOpen(true);
  };

  return (
    <div className="container mx-auto px-2 sm:px-4 py-8 sm:py-16 lg:py-24 min-h-screen">
      <div className="sticky top-16 md:top-0 bg-background/95 backdrop-blur-sm z-10 py-3 sm:py-4 mb-4 sm:mb-8">
        <div className="flex justify-center items-center flex-wrap gap-2 sm:gap-4">
            <button
              onClick={() => setActiveCategory('All')}
              className={cn(
                'font-body tracking-widest transition-all duration-300 text-xs sm:text-sm px-2 py-1 sm:px-0 sm:py-0 rounded sm:rounded-none',
                activeCategory === 'All' 
                  ? 'font-bold opacity-100 bg-primary text-primary-foreground sm:bg-transparent sm:text-foreground' 
                  : 'font-normal opacity-30 hover:opacity-100'
              )}
            >
              {dictionary.pages.portfolioAll.toUpperCase()}
            </button>
            {visibleCategories.map((category) => (
              <button
                key={category.slug}
                onClick={() => setActiveCategory(category.slug)}
                className={cn(
                  'font-body tracking-widest transition-all duration-300 text-xs sm:text-sm px-2 py-1 sm:px-0 sm:py-0 rounded sm:rounded-none',
                  activeCategory === category.slug
                    ? 'font-bold opacity-100 bg-primary text-primary-foreground sm:bg-transparent sm:text-foreground' 
                    : 'font-normal opacity-30 hover:opacity-100'
                )}
              >
                {category.label.toUpperCase()}
              </button>
            ))}
        </div>
      </div>

      {isEditorialCategory ? (
        <div className="space-y-14 sm:space-y-16">
          {editorialStories.map(([storyLabel, storyImages]) => (
            <section key={storyLabel} className="space-y-4 sm:space-y-5">
              <h2 className="text-sm sm:text-base font-semibold tracking-[0.2em] uppercase">{storyLabel}</h2>
              <div className="space-y-3 sm:space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-start gap-2 sm:gap-3 lg:gap-4">
                {storyImages.filter(image => image.aspect_ratio !== 'portrait').map((image) => (
                  <div
                    key={image.id}
                    className={cn(
                      'w-full overflow-hidden',
                      image.aspect_ratio === 'portrait' ? 'aspect-[4/5]' : 'aspect-[3/2]',
                    )}
                    onClick={() => openLightbox(image)}
                  >
                    <div className="relative h-full overflow-hidden cursor-pointer group shadow-md">
                      <Image
                        src={image.image_url}
                        alt={image.description || ''}
                        width={image.width}
                        height={image.height}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                        className="h-full w-full object-cover transition-all duration-400 saturate-[.9] group-hover:saturate-100"
                        data-ai-hint={image.alt_text || ''}
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                      />
                      </div>
                    </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-start gap-2 sm:gap-3 lg:gap-4">
                {storyImages.filter(image => image.aspect_ratio === 'portrait').map((image) => (
                  <PortfolioImageCard key={image.id} image={image} onClick={openLightbox} />
                ))}
              </div>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-2 sm:space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-start gap-1 sm:gap-1.5 lg:gap-2">
          {filtered.filter(image => image.aspect_ratio !== 'portrait').map((image) => (
            <div
              key={image.id}
              className={cn(
                'w-full overflow-hidden',
                image.aspect_ratio === 'portrait' ? 'aspect-[4/5]' : 'aspect-[3/2]',
              )}
              onClick={() => openLightbox(image)}
            >
              <div className="relative h-full overflow-hidden cursor-pointer group shadow-md">
                <Image
                  src={image.image_url}
                  alt={image.description || ''}
                  width={image.width}
                  height={image.height}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                  className="h-full w-full object-cover transition-all duration-400 saturate-[.9] group-hover:saturate-100"
                  data-ai-hint={image.alt_text || ''}
                  placeholder="blur"
                  blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                />
              </div>
            </div>
          ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-start gap-1 sm:gap-1.5 lg:gap-2">
            {filtered.filter(image => image.aspect_ratio === 'portrait').map((image) => (
              <PortfolioImageCard key={image.id} image={image} onClick={openLightbox} />
            ))}
          </div>
        </div>
      )}

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-[85vw] max-h-[85vh] w-auto h-auto bg-transparent border-0 shadow-none flex items-center justify-center p-0">
          {selectedImage && (
            <Image
              src={selectedImage.image_url}
              alt={selectedImage.description || ''}
              width={1600}
              height={1200}
              className="w-auto h-auto object-contain max-w-[85vw] max-h-[85vh] rounded-lg"
              data-ai-hint={selectedImage.alt_text || ''}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function getEditorialStoryLabel(title: string | null): string {
  const normalizedTitle = (title || '').trim();
  if (!normalizedTitle) return 'Untitled Story';
  const [storyLabel] = normalizedTitle.split(' - ');
  return (storyLabel || normalizedTitle).trim();
}

function PortfolioImageCard({ image, onClick }: { image: FullImage; onClick: (image: FullImage) => void }) {
  return (
    <div
      className={cn(
        'w-full overflow-hidden',
        image.aspect_ratio === 'portrait' ? 'aspect-[4/5]' : 'aspect-[3/2]',
      )}
      onClick={() => onClick(image)}
    >
      <div className="relative h-full overflow-hidden cursor-pointer group shadow-md">
        <Image
          src={image.image_url}
          alt={image.description || ''}
          width={image.width}
          height={image.height}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className="h-full w-full object-cover transition-all duration-400 saturate-[.9] group-hover:saturate-100"
          data-ai-hint={image.alt_text || ''}
          placeholder="blur"
          blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
        />
      </div>
    </div>
  );
}

function getFallbackDimensions(aspectRatio: FullImage['aspect_ratio']): { width: number; height: number } {
  if (aspectRatio === 'portrait') return { width: 800, height: 1200 };
  if (aspectRatio === 'square') return { width: 1000, height: 1000 };
  return { width: 1200, height: 800 };
}
