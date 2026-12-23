"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import ParallaxHero from '@/components/parallax-hero';
import StatsSection from '@/components/stats-section';
import { cn } from '@/lib/utils';
import { PortfolioService, type PortfolioImageWithCategory } from '@/lib/supabase';
import { Instagram, Facebook, Phone, MessageCircle } from 'lucide-react';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';
import AwardsList from '@/components/awards-list';
import GenreFinder from '@/components/genre-finder';
import ClientLogos from '@/components/client-logos';
import { useLocale } from '@/components/locale-provider';
import {
    findPortfolioCategoryGroup,
    groupPortfolioCategories,
    type PortfolioCategoryGroup,
} from '@/lib/portfolio-categories';

export default function Home() {
    const { locale, dictionary } = useLocale();
    const site = 'commercial';
    const [scrollPercentage, setScrollPercentage] = useState(0);
    const [localTime, setLocalTime] = useState('');
    const [contactEmail, setContactEmail] = useState('ahmedamfareed@gmail.com');
    const [displayTagline, setDisplayTagline] = useState('');
    
    // Intersection observers for scroll animations
    const { ref: awardsExhibitionsRef, isIntersecting: awardsExhibitionsVisible } = useIntersectionObserver({
        threshold: 0.15,
        rootMargin: '-40px 0px',
    });

    const [commercialIntroComplete, setCommercialIntroComplete] = useState(true);
    const [selectedCategorySlug, setSelectedCategorySlug] = useState('');
    const [categories, setCategories] = useState<PortfolioCategoryGroup[]>([]);
    const [allImages, setAllImages] = useState<PortfolioImageWithCategory[]>([]);
    const [featuredImages, setFeaturedImages] = useState<PortfolioImageWithCategory[]>([]);
    const [heroImageId, setHeroImageId] = useState<string | null>(null);
    const [heroImages, setHeroImages] = useState<{ id: string; imageUrl: string; description: string; imageHint?: string }[]>([]);
    const [gridImages, setGridImages] = useState<{ imageUrl: string; description: string; imageHint?: string; categoryId?: string | null; aspectRatio?: string }[]>([]);
    const [contactImage, setContactImage] = useState<{ imageUrl: string; description: string; imageHint?: string } | null>(null);
    const [featuredStory, setFeaturedStory] = useState('');
    const [currentGridImageIndices, setCurrentGridImageIndices] = useState<number[]>([0, 1, 2, 3, 4, 5]);
    // Removed local awards/exhibitions preview state – we now reuse <AwardsList /> logic directly.

    useEffect(() => {
        const handleScroll = () => {
            const scrollTop = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const scrolled = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
            setScrollPercentage(scrolled);
        };

        window.addEventListener('scroll', handleScroll);

        // Set local time
        const now = new Date();
        const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setLocalTime(timeString);

        // Load images and settings from Supabase
        (async () => {
            const requestedCategory = new URLSearchParams(window.location.search).get('category');
            const storedCategory = window.sessionStorage.getItem('commercial-genre');
            setDisplayTagline(dictionary.hero.commercial);

            const [heroSetting, featuredImagesRaw, allImagesRaw, emailSetting, categoryDataRaw] = await Promise.all([
                PortfolioService.getSetting('hero_image_id', site),
                PortfolioService.getFeaturedImages(site),
                PortfolioService.getImages(undefined, site),
                PortfolioService.getSetting('contact_email', site),
                PortfolioService.getCategories(site),
            ]);
            const [featuredImages, allImages, categoryData] = await Promise.all([
                PortfolioService.localizeRecords(featuredImagesRaw, site, locale, 'image', ['title', 'description', 'alt_text']),
                PortfolioService.localizeRecords(allImagesRaw, site, locale, 'image', ['title', 'description', 'alt_text']),
                PortfolioService.localizeRecords(categoryDataRaw, site, locale, 'category', ['name', 'display_name', 'description']),
            ]);
            const categoryGroups = groupPortfolioCategories(categoryData, dictionary.genre.events);
            setCategories(categoryGroups);
            setAllImages(allImages);
            setFeaturedImages(featuredImages);
            setHeroImageId(heroSetting?.value || null);
            const selectedGroup = findPortfolioCategoryGroup(categoryGroups, requestedCategory || storedCategory);
            if (selectedGroup) {
                setSelectedCategorySlug(selectedGroup.slug);
                setCommercialIntroComplete(true);
                window.sessionStorage.setItem('commercial-genre', selectedGroup.slug);
                window.dispatchEvent(new Event('commercial-genre-selected'));
            } else {
                setSelectedCategorySlug('');
                setCommercialIntroComplete(false);
                if (storedCategory) window.sessionStorage.removeItem('commercial-genre');
            }

            // Set contact email if available
            if (emailSetting?.value) {
                setContactEmail(emailSetting.value);
            }

            // Awards & Exhibitions now handled by standalone <AwardsList /> below.
        })();

        return () => window.removeEventListener('scroll', handleScroll);
    }, [dictionary, locale, site]);

    useEffect(() => {
        const selectedGroup = findPortfolioCategoryGroup(categories, selectedCategorySlug);
        const selectedIds = selectedGroup?.categoryIds;
        const homepageImages = selectedIds
            ? allImages.filter(image => image.category_id && selectedIds.includes(image.category_id))
            : allImages;
        const homepageFeaturedImages = selectedIds
            ? featuredImages.filter(image => image.category_id && selectedIds.includes(image.category_id))
            : featuredImages;
        const images = homepageImages.length > 0 ? homepageImages : homepageFeaturedImages;
        const hero = (heroImageId && images.find(image => image.id === heroImageId)) ||
            images.find(image => image.is_hero) ||
            homepageFeaturedImages[0] ||
            images[0];

        if (!hero) {
            setHeroImages([]);
            setGridImages([]);
            setContactImage(null);
            return;
        }

        setFeaturedStory(hero.title || hero.description || '');
        const rest = images.filter(image => image.id !== hero.id).slice(0, 2);
        setHeroImages([
            { id: hero.id, imageUrl: hero.image_url, description: hero.description || '', imageHint: hero.alt_text || '' },
            ...rest.map(image => ({ id: image.id, imageUrl: image.image_url, description: image.description || '', imageHint: image.alt_text || '' })),
        ]);

        const grid = images
            .filter(image => image.aspect_ratio !== 'portrait')
            .map(image => ({
                imageUrl: image.image_url,
                description: image.description || '',
                imageHint: image.alt_text || '',
                categoryId: image.category_id,
                aspectRatio: image.aspect_ratio,
            }));
        setGridImages(grid);
        setContactImage(grid[grid.length - 1] || null);
    }, [allImages, categories, featuredImages, heroImageId, selectedCategorySlug]);

    // Scroll to the top of the page on load
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const selectedCategory = findPortfolioCategoryGroup(categories, selectedCategorySlug);
    const displayedGridImages = selectedCategory
        ? gridImages.filter(image => image.categoryId && selectedCategory.categoryIds.includes(image.categoryId))
        : gridImages;

    // Grid image rotation effect: rotate one random tile at a time, no fades
    useEffect(() => {
        setCurrentGridImageIndices([0, 1, 2, 3, 4, 5]);
        if (displayedGridImages.length <= 6) return;
        const interval = setInterval(() => {
            setCurrentGridImageIndices(prev => {
                const next = [...prev];
                const tile = Math.floor(Math.random() * 6); // pick a tile to update
                const currentIndex = next[tile];
                let newIndex = (currentIndex + 1) % displayedGridImages.length;
                // ensure not duplicating any currently visible image
                const visibleSet = new Set(next);
                let attempts = 0;
                while (visibleSet.has(newIndex) && attempts < displayedGridImages.length) {
                    newIndex = (newIndex + 1) % displayedGridImages.length;
                    attempts++;
                }
                next[tile] = newIndex;
                return next;
            });
        }, 700);
        return () => clearInterval(interval);
    }, [displayedGridImages.length, selectedCategorySlug]);

    const chooseGenre = (categorySlug: string) => {
        setSelectedCategorySlug(categorySlug);
        setCommercialIntroComplete(true);
        window.sessionStorage.setItem('commercial-genre', categorySlug);
        const localizedRoot = locale === 'en' ? '/' : `/${locale}`;
        const selectedUrl = new URL(localizedRoot, window.location.origin);
        selectedUrl.searchParams.set('category', categorySlug);
        window.history.replaceState(null, '', selectedUrl);
        window.dispatchEvent(new Event('commercial-genre-selected'));
    };

    if (!commercialIntroComplete) {
        return <GenreFinder imageUrl={heroImages[0]?.imageUrl} imageAlt={heroImages[0]?.imageHint} genres={categories.map(category => ({ id: category.slug, label: category.label }))} onSelect={chooseGenre} />;
    }



    return (
        <div className="w-full min-w-0 max-w-full overflow-x-clip bg-background text-foreground selection:bg-accent selection:text-accent-foreground">
            {/* PROGRESS THREAD */}
            <div className="fixed right-2 top-0 z-50 hidden h-full w-px bg-border/50 sm:right-5 sm:block">
                <div className="absolute top-0 left-0 h-full w-full bg-primary transition-transform duration-150 ease-linear" style={{ transform: `scaleY(${scrollPercentage / 100})`, transformOrigin: 'top' }} />
            </div>
            
            {/* SECTION 1: INTRODUCTION */}
            {heroImages.length > 0 && <ParallaxHero images={heroImages} tagline={displayTagline} featuredTitle={featuredStory} />}

            {/* SECTION 2: THE WORK - 2x3 rotating grid */}
            <section id="work" className="w-full min-w-0 overflow-hidden py-5 md:py-10">
                {displayedGridImages.length > 0 && (
                    <>
                        <div className="grid w-full min-w-0 grid-cols-2 gap-[2px] sm:gap-1 md:grid-cols-3 md:gap-2 lg:gap-3" style={{ gridAutoRows: 'minmax(100px, 1fr)' }}>
                            {Array.from({ length: 6 }, (_, index) => {
                                const imageIndex = currentGridImageIndices[index] ?? index % displayedGridImages.length;
                                const image = displayedGridImages.length > 0 ? displayedGridImages[imageIndex % displayedGridImages.length] : undefined;
                                return (
                                    <div key={index} className="relative overflow-hidden bg-gray-100 aspect-[4/3]">
                                        {image && (
                                            <Image 
                                                src={image.imageUrl} 
                                                alt={image.imageHint || image.description || ''}
                                                fill
                                                loading="lazy"
                                                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 33vw"
                                                className="object-cover"
                                                data-ai-hint={image.description} 
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        {/* Explore More Button */}
                        <div className="flex w-full justify-center px-5 mt-7 sm:mt-8">
                            <ExploreMoreButton categorySlug={selectedCategorySlug} />
                        </div>
                    </>
                )}
            </section>
            
            {/* SECTION 3: AWARDS & EXHIBITIONS (reused component) */}
            <section id="recognition"
                ref={awardsExhibitionsRef}
                className={cn(
                    "w-full py-8 md:py-14 px-3 sm:px-4 md:px-6 lg:px-8 transition-all duration-1000 ease-out",
                    awardsExhibitionsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
                )}
            >
                <div className={cn(
                    "max-w-5xl mx-auto transition-all duration-700", 
                    awardsExhibitionsVisible ? 'opacity-100' : 'opacity-0'
                )}>
                    <AwardsList />
                </div>
            </section>

            {/* SECTION 4: THE NUMBERS */}
            <StatsSection />
            <ClientLogos site={site} />

                {/* Removed personality section to keep homepage focused and clean */}

            {/* SECTION 4: THE INVITATION + social links */}
            <section className="relative flex w-full flex-col items-center justify-center px-5 py-16 text-center sm:p-8 md:p-12">
                {contactImage && (
                    <div className="absolute inset-0 -z-10">
                        <Image
                            src={contactImage.imageUrl}
                            alt=""
                            fill
                            loading="lazy"
                            className="object-cover blur-sm"
                            aria-hidden="true"
                        />
                        <div className="absolute inset-0 bg-background/80" />
                    </div>
                )}
                <div className="relative z-10 text-foreground">
                    <h2 className="font-headline text-3xl md:text-5xl mb-6">{dictionary.home.together}</h2>
                    <a href={`mailto:${contactEmail}`} className="block max-w-full break-all text-base font-body hover:underline sm:text-lg md:text-2xl">
                        {contactEmail}
                    </a>
                    <p className="text-sm text-muted-foreground mb-6">{dictionary.home.response}</p>
                    <div className="flex items-center justify-center gap-6 text-muted-foreground">
                        <a href="https://facebook.com/ahmadafareed/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="hover:text-foreground">
                            <Facebook className="w-6 h-6" />
                        </a>
                        <a href="https://instagram.com/fareedph" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:text-foreground">
                            <Instagram className="w-6 h-6" />
                        </a>
                        <a href="https://wa.me/201280021316" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="hover:text-foreground">
                            <MessageCircle className="w-6 h-6" />
                        </a>
                        <a href="tel:+201280021316" aria-label="Phone" className="hover:text-foreground">
                            <Phone className="w-6 h-6" />
                        </a>
                    </div>
                    <p className="text-xs text-muted-foreground/60 mt-6">Currently {localTime} in my timezone.</p>
                </div>
            </section>
            {/* Removed final full-width image to keep the page lean */}
        </div>
    );
}

function ExploreMoreButton({ categorySlug }: { categorySlug: string }) {
    const { dictionary, locale } = useLocale();
    const localePrefix = locale === 'en' ? '' : `/${locale}`;
    const query = categorySlug ? `?category=${encodeURIComponent(categorySlug)}` : '';
    const href = `${localePrefix}/portfolio${query}`;
    return (
        <a
            href={href}
            className="inline-block px-8 py-3 rounded bg-primary text-primary-foreground font-semibold text-lg shadow hover:bg-primary/90 transition-colors duration-200"
        >
            {dictionary.home.explore}
        </a>
    );
}
