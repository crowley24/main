
(function () {
    'use strict';

    /*
     * MOB_INTERFACE 3.3.8
     * 3D CINEMATIC DEPTH
     * TMDB Language-Free Poster Priority
     * Portrait Poster Slideshow
     * Fullscreen Portrait Poster — COVER
     * Single Background Image — No Duplicate
     * No Landscape Backdrop Replacement
     * Smooth Progressive Background Loading
     * Flicker-Free Background Transition
     * Dynamic Logo Position
     * Adaptive Background
     * Multiple Card Themes
     * Fixed Cinematic Background
     * Scroll Blur & Darkening Overlay
     * Background & Title Logo Quality Settings
     * Delayed Text Fallback — Logo First
     * Enhanced 3D Logo Depth
     * Soft Cinematic Glow
     * Perspective Logo Reveal
     * Fixed Logo Dimensions
     * Lampa Mobile
     */

    if (window.MOB_INTERFACE_V338_READY) return;
    window.MOB_INTERFACE_V338_READY = true;

    var started = false;

    var activeRenderToken = 0;
    var currentActiveId = null;
    var detailsCache = {};

    var slideshowTimer = null;
    var activityCheckTimer = null;

    var backgroundElement = null;
    var backgroundImage = null;
    var backgroundImageNext = null;
    var backgroundScrollEffect = null;
    var activeCardElement = null;

    var scrollEffectFrame = null;

    var domObserver = null;
    var cleanupFrame = null;
    var activeDetailsRequest = null;

    var backgroundRequestId = 0;

    var activeBackdrops = [];
    var slideshowIndex = 0;
    var slideshowLoading = false;

    var currentBackgroundMode = 'portrait';

    var settings = [
        { id: 'mobile_interface_animation', value: true },
        { id: 'mobile_interface_ui_anim', value: true },
        { id: 'mobile_interface_ui_anim_effect', value: 'cinematic' },
        { id: 'mobile_interface_theme', value: 'cinematic' },
        { id: 'mobile_interface_slideshow', value: true },
        { id: 'mobile_interface_slideshow_time', value: '10000' },
        { id: 'mobile_interface_slideshow_quality', value: 'w1280' },
        { id: 'mobile_interface_logo_size_v2', value: '125' },
        { id: 'mobile_interface_logo_quality', value: 'w500' },
        { id: 'mobile_interface_show_tagline', value: true },
        { id: 'mobile_interface_blocks_gap', value: '8px' },
        { id: 'mobile_interface_ratings_size', value: '0.45em' },
        { id: 'mobile_interface_studios', value: true }
    ];

    settings.forEach(function (item) {
        if (Lampa.Storage.get(item.id, 'unset') === 'unset') {
            Lampa.Storage.set(item.id, item.value);
        }
    });

    /*
     * HELPERS
     */

    function getTheme() {
        var theme = Lampa.Storage.get(
            'mobile_interface_theme',
            'cinematic'
        );

        var allowed = [
            'cinematic',
            'netflix',
            'minimal',
            'classic'
        ];

        return allowed.indexOf(theme) !== -1
            ? theme
            : 'cinematic';
    }

    function getImageQuality(settingId, fallback, allowed) {
        var quality = Lampa.Storage.get(
            settingId,
            fallback
        );

        return allowed.indexOf(quality) !== -1
            ? quality
            : fallback;
    }

    function getBackdropQuality() {
        return getImageQuality(
            'mobile_interface_slideshow_quality',
            'w1280',
            ['w500', 'w780', 'w1280', 'original']
        );
    }

    function getTitleLogoQuality() {
        return getImageQuality(
            'mobile_interface_logo_quality',
            'w500',
            ['w300', 'w500', 'w780', 'original']
        );
    }

    function isMobile() {
        return window.innerWidth <= 600;
    }

    function isRenderValid($render, token) {
        return token === activeRenderToken &&
            $render &&
            $render.length &&
            document.body.contains($render[0]);
    }

    /*
     * RESOURCE MANAGEMENT
     */

    function stopSlideshow() {
        if (slideshowTimer) {
            clearInterval(slideshowTimer);
            slideshowTimer = null;
        }

        slideshowLoading = false;
    }

    function stopActivityCheck() {
        if (activityCheckTimer) {
            clearInterval(activityCheckTimer);
            activityCheckTimer = null;
        }
    }

    function abortDetailsRequest() {
        if (activeDetailsRequest) {
            try {
                activeDetailsRequest.abort();
            } catch (e) {}

            activeDetailsRequest = null;
        }
    }

    function invalidateBackgroundRequests() {
        backgroundRequestId++;
    }

    function removeFixedBackground() {
        stopSlideshow();
        stopActivityCheck();
        stopScrollEffect();

        invalidateBackgroundRequests();

        if (backgroundElement && backgroundElement.parentNode) {
            backgroundElement.parentNode.removeChild(backgroundElement);
        }

        backgroundElement = null;
        backgroundImage = null;
        backgroundImageNext = null;
        backgroundScrollEffect = null;
        activeCardElement = null;

        activeBackdrops = [];
        slideshowIndex = 0;
        slideshowLoading = false;
        currentBackgroundMode = 'portrait';
    }

    function cleanupActiveCard(invalidateToken) {
        if (invalidateToken !== false) {
            activeRenderToken++;
        }

        currentActiveId = null;

        stopSlideshow();
        stopActivityCheck();
        stopScrollEffect();
        abortDetailsRequest();

        removeFixedBackground();
    }

    /*
     * SCROLL EFFECT
     */

    function getActiveCardScrollTop() {
        if (!activeCardElement) return 0;

        var total = window.pageYOffset ||
            document.documentElement.scrollTop ||
            document.body.scrollTop ||
            0;

        var node = activeCardElement.parentElement;

        while (
            node &&
            node !== document.body &&
            node !== document.documentElement
        ) {
            if (node.scrollHeight > node.clientHeight + 10) {
                var style = window.getComputedStyle(node);

                var overflow = (
                    (style.overflowY || '') +
                    ' ' +
                    (style.overflow || '')
                );

                if (/auto|scroll|overlay/.test(overflow)) {
                    total += node.scrollTop || 0;
                }
            }

            node = node.parentElement;
        }

        return total;
    }

    function updateScrollEffect() {
        if (
            !backgroundElement ||
            !backgroundScrollEffect
        ) return;

        if (scrollEffectFrame) return;

        scrollEffectFrame = requestAnimationFrame(function () {
            scrollEffectFrame = null;

            if (
                !backgroundElement ||
                !backgroundScrollEffect
            ) return;

            var scrollTop = getActiveCardScrollTop();

            var progress = Math.max(
                0,
                Math.min(1, scrollTop / 550)
            );

            progress = progress * progress * (3 - 2 * progress);

            var blur = (progress * 7).toFixed(2);
            var dark = (progress * 0.42).toFixed(3);

            backgroundScrollEffect.style.setProperty(
                '--mi-scroll-blur',
                blur + 'px'
            );

            backgroundScrollEffect.style.setProperty(
                '--mi-scroll-dark',
                dark
            );
        });
    }

    function startScrollEffect() {
        stopScrollEffect();

        if (
            !backgroundElement ||
            !backgroundScrollEffect
        ) return;

        window.addEventListener(
            'scroll',
            updateScrollEffect,
            true
        );

        updateScrollEffect();
    }

    function stopScrollEffect() {
        window.removeEventListener(
            'scroll',
            updateScrollEffect,
            true
        );

        if (scrollEffectFrame) {
            cancelAnimationFrame(scrollEffectFrame);
            scrollEffectFrame = null;
        }
    }

    /*
     * BACKGROUND ANIMATION
     */

    function getSlideshowInterval() {
        var interval = parseInt(
            Lampa.Storage.get(
                'mobile_interface_slideshow_time',
                '10000'
            ),
            10
        );

        if (!interval || interval < 1000) {
            interval = 10000;
        }

        return interval;
    }

    function updateBackgroundAnimation() {
        if (!backgroundImage || !backgroundImageNext) return;

        var enabled = !!Lampa.Storage.get(
            'mobile_interface_animation'
        );

        var slideshowEnabled = !!Lampa.Storage.get(
            'mobile_interface_slideshow'
        );

        var duration = slideshowEnabled
            ? getSlideshowInterval() * 2
            : 28000;

        [backgroundImage, backgroundImageNext].forEach(function (img) {
            img.style.setProperty(
                '--mi-kenburns-duration',
                duration + 'ms'
            );

            if (enabled) {
                img.classList.add('mi-kenburns');
            } else {
                img.classList.remove('mi-kenburns');
            }
        });
    }

    function restartImageAnimation(img) {
        if (!img) return;

        img.classList.remove('mi-kenburns');

        if (Lampa.Storage.get('mobile_interface_animation')) {
            void img.offsetWidth;
            img.classList.add('mi-kenburns');
        }
    }

    /*
     * FIXED BACKGROUND
     *
     * Два шари для плавного переходу
     * між постерами слайд-шоу.
     *
     * Жодного дубльованого або розмитого постера.
     */

    function createFixedBackground(cardElement) {
        cleanupActiveCard(false);

        activeCardElement = cardElement || null;

        backgroundElement = document.createElement('div');
        backgroundElement.className = 'mi-fixed-background';
        backgroundElement.setAttribute('aria-hidden', 'true');

        backgroundImage = document.createElement('img');
        backgroundImage.className =
            'mi-fixed-background__image visible mi-portrait';

        backgroundImageNext = document.createElement('img');
        backgroundImageNext.className =
            'mi-fixed-background__image mi-portrait';

        backgroundScrollEffect = document.createElement('div');
        backgroundScrollEffect.className =
            'mi-fixed-background__scroll-effect';

        backgroundScrollEffect.style.setProperty(
            '--mi-scroll-blur',
            '0px'
        );

        backgroundScrollEffect.style.setProperty(
            '--mi-scroll-dark',
            '0'
        );

        var gradient = document.createElement('div');
        gradient.className = 'mi-fixed-background__gradient';

        backgroundElement.appendChild(backgroundImage);
        backgroundElement.appendChild(backgroundImageNext);
        backgroundElement.appendChild(backgroundScrollEffect);
        backgroundElement.appendChild(gradient);

        document.body.appendChild(backgroundElement);

        updateBackgroundAnimation();
        startScrollEffect();
        startActivityCheck();
    }

    /*
     * FLICKER-FREE BACKGROUND TRANSITION
     *
     * mode:
     * portrait  — вертикальний постер, object-fit: cover
     * landscape — горизонтальний кадр, object-fit: cover
     */

    function setFixedBackground(url, token, callback, finalUrl, mode) {
        mode = mode === 'landscape'
            ? 'landscape'
            : 'portrait';

        if (
            !url ||
            token !== activeRenderToken ||
            !backgroundElement ||
            !backgroundImage ||
            !backgroundImageNext
        ) {
            if (callback) callback(false);
            return;
        }

        var requestId = ++backgroundRequestId;

        function isRequestValid() {
            return requestId === backgroundRequestId &&
                token === activeRenderToken &&
                backgroundElement &&
                document.body.contains(backgroundElement);
        }

        function resetNextLayer() {
            if (!backgroundImageNext) return;

            backgroundImageNext.style.setProperty(
                'transition',
                'none',
                'important'
            );

            backgroundImageNext.classList.remove('visible');
            backgroundImageNext.classList.remove(
                'mi-portrait',
                'mi-landscape'
            );

            void backgroundImageNext.offsetWidth;

            backgroundImageNext.style.removeProperty('transition');
        }

        function loadAndDecode(img, source, done) {
            var completed = false;

            function finish(success) {
                if (completed) return;

                completed = true;

                img.onload = null;
                img.onerror = null;

                done(!!success);
            }

            function decode() {
                if (!isRequestValid()) {
                    finish(false);
                    return;
                }

                if (
                    !img.naturalWidth ||
                    !img.naturalHeight
                ) {
                    finish(false);
                    return;
                }

                if (typeof img.decode === 'function') {
                    img.decode().then(function () {
                        if (!isRequestValid()) {
                            finish(false);
                            return;
                        }

                        finish(
                            img.naturalWidth > 0 &&
                            img.naturalHeight > 0
                        );
                    }).catch(function () {
                        finish(
                            img.complete &&
                            img.naturalWidth > 0
                        );
                    });
                } else {
                    finish(true);
                }
            }

            img.onload = decode;

            img.onerror = function () {
                finish(false);
            };

            img.src = source;

            if (
                img.complete &&
                img.naturalWidth > 0
            ) {
                decode();
            }
        }

        function displayImage(source, done) {
            if (!isRequestValid()) {
                if (done) done(false);
                return;
            }

            var next = backgroundImageNext;
            var current = backgroundImage;

            if (!next || !current) {
                if (done) done(false);
                return;
            }

            resetNextLayer();

            next.classList.add(
                mode === 'portrait'
                    ? 'mi-portrait'
                    : 'mi-landscape'
            );

            loadAndDecode(next, source, function (loaded) {
                if (!loaded || !isRequestValid()) {
                    if (done) done(false);
                    return;
                }

                var transitionFinished = false;
                var fallbackTimer = null;

                function finishTransition() {
                    if (transitionFinished) return;

                    transitionFinished = true;

                    next.removeEventListener(
                        'transitionend',
                        onTransitionEnd
                    );

                    if (fallbackTimer) {
                        clearTimeout(fallbackTimer);
                        fallbackTimer = null;
                    }

                    if (!isRequestValid()) return;

                    current.classList.remove('visible');

                    backgroundImage = next;
                    backgroundImageNext = current;

                    currentBackgroundMode = mode;

                    updateBackgroundAnimation();

                    if (done) done(true);
                }

                function onTransitionEnd(event) {
                    if (
                        event.target !== next ||
                        event.propertyName !== 'opacity'
                    ) return;

                    finishTransition();
                }

                next.addEventListener(
                    'transitionend',
                    onTransitionEnd
                );

                requestAnimationFrame(function () {
                    if (!isRequestValid()) {
                        if (done) done(false);
                        return;
                    }

                    requestAnimationFrame(function () {
                        if (!isRequestValid()) {
                            if (done) done(false);
                            return;
                        }

                        next.classList.add('visible');

                        fallbackTimer = setTimeout(
                            finishTransition,
                            1000
                        );
                    });
                });
            });
        }

        displayImage(url, function (previewDisplayed) {
            if (!previewDisplayed || !isRequestValid()) {
                if (callback) callback(false);
                return;
            }

            if (
                !finalUrl ||
                finalUrl === url
            ) {
                if (callback) callback(true);
                return;
            }

            displayImage(finalUrl, function (finalDisplayed) {
                if (callback) {
                    callback(!!finalDisplayed);
                }
            });
        });
    }

    /*
     * ACTIVITY CHECK
     */

    function checkCardPresence() {
        if (!activeCardElement || !backgroundElement) return;

        if (
            !document.body.contains(activeCardElement) ||
            !activeCardElement.getClientRects().length
        ) {
            cleanupActiveCard(true);
        }
    }

    function checkActiveActivity() {
        if (!activeCardElement || !backgroundElement) return;

        try {
            var active = null;

            if (
                Lampa.Activity &&
                typeof Lampa.Activity.active === 'function'
            ) {
                active = Lampa.Activity.active();
            }

            if (!active) return;

            var component = active.component || '';

            if (
                component &&
                component !== 'full' &&
                component !== 'full_start'
            ) {
                cleanupActiveCard(true);
            }
        } catch (e) {}
    }

    function startActivityCheck() {
        stopActivityCheck();

        if (!activeCardElement || !backgroundElement) return;

        activityCheckTimer = setInterval(function () {
            if (!activeCardElement || !backgroundElement) {
                stopActivityCheck();
                return;
            }

            checkActiveActivity();

            if (backgroundElement) {
                checkCardPresence();
            }
        }, 250);
    }

    /*
     * DOM OBSERVER
     */

    function startDomObserver() {
        if (domObserver || !document.body) return;

        domObserver = new MutationObserver(function () {
            if (
                !activeCardElement ||
                !backgroundElement ||
                cleanupFrame
            ) return;

            cleanupFrame = requestAnimationFrame(function () {
                cleanupFrame = null;
                checkCardPresence();
            });
        });

        domObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'hidden']
        });
    }

    /*
     * POSTER SLIDESHOW
     *
     * Only vertical language-free TMDB posters.
     * Smooth transition between poster images.
     */

    function getBackdropUrl(item, quality) {
        if (!item || !item.file_path) return '';

        return Lampa.TMDB.image(
            '/t/p/' +
            (quality || getBackdropQuality()) +
            item.file_path
        );
    }

    function startPosterSlideshow(items, token) {
        stopSlideshow();

        activeBackdrops = items || [];

        updateBackgroundAnimation();

        if (
            !Lampa.Storage.get('mobile_interface_slideshow') ||
            activeBackdrops.length < 2 ||
            token !== activeRenderToken
        ) return;

        slideshowLoading = false;

        slideshowTimer = setInterval(function () {
            if (
                token !== activeRenderToken ||
                !backgroundElement ||
                !document.body.contains(backgroundElement)
            ) {
                stopSlideshow();
                return;
            }

            if (slideshowLoading) return;

            slideshowLoading = true;

            var nextIndex = (
                slideshowIndex + 1
            ) % activeBackdrops.length;

            var poster = activeBackdrops[nextIndex];

            var previewUrl = getBackdropUrl(
                poster,
                'w780'
            );

            var finalUrl = getBackdropUrl(
                poster,
                getBackdropQuality()
            );

            if (!previewUrl) {
                slideshowLoading = false;
                return;
            }

            setFixedBackground(
                previewUrl,
                token,
                function (success) {
                    slideshowLoading = false;

                    if (
                        !success ||
                        token !== activeRenderToken
                    ) return;

                    slideshowIndex = nextIndex;
                },
                finalUrl,
                'portrait'
            );

        }, getSlideshowInterval());
    }

    function restartActiveSlideshow() {
        if (!activeCardElement || !backgroundElement) return;

        updateBackgroundAnimation();

        if (!Lampa.Storage.get('mobile_interface_slideshow')) {
            stopSlideshow();
            return;
        }

        if (activeBackdrops.length > 1) {
            startPosterSlideshow(
                activeBackdrops,
                activeRenderToken
            );
        }
    }

    /*
     * IMAGE ANALYSIS
     */

    function isImageDark(src, callback) {
        var img = new Image();

        img.crossOrigin = 'Anonymous';

        img.onload = function () {
            try {
                var canvas = document.createElement('canvas');
                var ctx = canvas.getContext('2d');

                canvas.width = canvas.height = 40;

                ctx.drawImage(img, 0, 0, 40, 40);

                var pixels = ctx.getImageData(
                    0, 0, 40, 40
                ).data;

                var total = 0;
                var count = 0;
                var hasColor = false;

                for (var i = 0; i < pixels.length; i += 4) {
                    if (pixels[i + 3] < 50) continue;

                    var r = pixels[i];
                    var g = pixels[i + 1];
                    var b = pixels[i + 2];

                    total += (
                        r * 299 +
                        g * 587 +
                        b * 114
                    ) / 1000;

                    count++;

                    if (
                        Math.max(r, g, b) -
                        Math.min(r, g, b) > 30
                    ) {
                        hasColor = true;
                    }
                }

                callback(
                    count > 0 &&
                    total / count < 110 &&
                    !hasColor
                );
            } catch (e) {
                callback(false);
            }
        };

        img.onerror = function () {
            callback(false);
        };

        img.src = src;
    }

    /*
     * DYNAMIC TITLE LOGO
     */

    function prepareTitleLogo($render, movie) {
        var $title = $render.find(
            '.full-start-new__title'
        ).first();

        if (!$title.length) return;

        var fallbackText = movie.title ||
            movie.name ||
            movie.original_title ||
            movie.original_name ||
            '';

        $title.attr('data-mi-title', fallbackText);

        $title
            .removeClass(
                'mi-logo-wide mi-logo-tall mi-logo-standard mi-title-text-mode mi-logo-ready'
            )
            .addClass('mi-title-loading')
            .empty();
    }

    function restoreTitleText($title, fallbackText) {
        if (!$title || !$title.length) return;

        var text = fallbackText || '';

        if (!text) {
            text = $title.attr('data-mi-title') || '';
        }

        $title
            .removeClass(
                'mi-logo-wide mi-logo-tall mi-logo-standard mi-title-loading mi-logo-ready'
            )
            .addClass('mi-title-text-mode')
            .empty();

        $('<span class="mi-title-fallback"></span>')
            .text(text)
            .appendTo($title);
    }

    function detectLogoShape(img, $title) {
        if (!img || !img.naturalWidth || !img.naturalHeight) return;

        var ratio = img.naturalWidth / img.naturalHeight;

        $title.removeClass(
            'mi-logo-wide mi-logo-tall mi-logo-standard'
        );

        if (ratio >= 2.35) {
            $title.addClass('mi-logo-wide');
        } else if (ratio <= 0.82) {
            $title.addClass('mi-logo-tall');
        } else {
            $title.addClass('mi-logo-standard');
        }

        $title.removeClass(
            'mi-title-text-mode mi-title-loading'
        );
    }

    function applyTitleLogo(data, movie, $render, token) {
        var $title = $render.find(
            '.full-start-new__title'
        ).first();

        if (!$title.length) return;

        var fallbackText = movie.title ||
            movie.name ||
            movie.original_title ||
            movie.original_name ||
            '';

        $title.attr('data-mi-title', fallbackText);

        $title
            .removeClass('mi-title-text-mode mi-logo-ready')
            .addClass('mi-title-loading')
            .empty();

        var logos = data.images && data.images.logos
            ? data.images.logos
            : [];

        if (!logos.length) {
            restoreTitleText($title, fallbackText);
            return;
        }

        var language = Lampa.Storage.get('language') || 'uk';

        var logo =
            logos.filter(function (item) {
                return item.iso_639_1 === language;
            })[0] ||
            logos.filter(function (item) {
                return item.iso_639_1 === 'uk';
            })[0] ||
            logos.filter(function (item) {
                return item.iso_639_1 === 'en';
            })[0] ||
            logos.filter(function (item) {
                return item.iso_639_1 === null;
            })[0] ||
            logos[0];

        if (!logo || !logo.file_path) {
            restoreTitleText($title, fallbackText);
            return;
        }

        var logoUrl = Lampa.TMDB.image(
            '/t/p/' +
            getTitleLogoQuality() +
            logo.file_path.replace('.svg', '.png')
        );

        var image = new Image();
        var logoFinished = false;

        image.alt = fallbackText;

        function finishLogo(success) {
            if (logoFinished) return;

            logoFinished = true;

            if (!isRenderValid($render, token)) return;

            if (
                !success ||
                !image.naturalWidth ||
                !image.naturalHeight
            ) {
                restoreTitleText($title, fallbackText);
                return;
            }

            $title
                .empty()
                .append(image)
                .addClass('mi-logo-ready');

            detectLogoShape(image, $title);
        }

        function decodeLogo() {
            if (!isRenderValid($render, token)) return;

            if (
                !image.complete ||
                !image.naturalWidth ||
                !image.naturalHeight
            ) {
                finishLogo(false);
                return;
            }

            if (typeof image.decode === 'function') {
                image.decode().then(function () {
                    finishLogo(
                        image.naturalWidth > 0 &&
                        image.naturalHeight > 0
                    );
                }).catch(function () {
                    finishLogo(
                        image.complete &&
                        image.naturalWidth > 0 &&
                        image.naturalHeight > 0
                    );
                });
            } else {
                finishLogo(true);
            }
        }

        image.onload = decodeLogo;

        image.onerror = function () {
            finishLogo(false);
        };

        image.src = logoUrl;

        if (
            image.complete &&
            image.naturalWidth > 0
        ) {
            decodeLogo();
        }
    }

    /*
     * STUDIO LOGOS
     */

    function chooseStudio(data, movie) {
        var isTv = !!(movie.name || movie.first_air_date);

        var primary = isTv
            ? (data.networks || [])
            : (data.production_companies || []);

        var secondary = isTv
            ? (data.production_companies || [])
            : (data.networks || []);

        var candidates = primary.concat(secondary);

        candidates = candidates.filter(function (item) {
            return item && item.logo_path;
        });

        if (!candidates.length) return null;

        return candidates[0];
    }

    function applyStudioLogo(data, movie, $render, token) {
        $render.find('.studio-header-brand').remove();

        if (!Lampa.Storage.get('mobile_interface_studios')) {
            return;
        }

        var studio = chooseStudio(data, movie);

        if (!studio || !studio.logo_path) return;

        var studioUrl = Lampa.TMDB.image(
            '/t/p/w200' + studio.logo_path
        );

        var $brand = $('<div class="studio-header-brand"></div>');

        var $img = $('<img>')
            .attr('src', studioUrl)
            .attr('alt', studio.name || '')
            .attr('loading', 'eager');

        $brand.append($img);

        $img.on('error', function () {
            if (token === activeRenderToken) {
                $brand.remove();
            }
        });

        isImageDark(studioUrl, function (dark) {
            if (
                token !== activeRenderToken ||
                !$render[0] ||
                !document.body.contains($render[0]) ||
                !$img[0] ||
                !$img[0].isConnected
            ) return;

            if (dark) {
                $img.addClass('is-dark-logo');
            }
        });

        var $title = $render.find(
            '.full-start-new__title'
        ).first();

        if ($title.length) {
            $title.before($brand);
        }
    }

    /*
     * METADATA
     */

    function hideDuplicateHeaderMetadata($render) {
        var $right = $render.find(
            '.full-start-new__right'
        ).first();

        if (!$right.length) return;

        var title = $right.find(
            '.full-start-new__title'
        ).first()[0];

        if (!title) return;

        $right.children().each(function () {
            var el = this;

            if (
                el === title ||
                el.classList.contains('plugin-meta-row') ||
                el.classList.contains('full-start-new__tagline') ||
                el.classList.contains('full-start-new__buttons') ||
                el.classList.contains('studio-header-brand')
            ) return;

            if (el.querySelector(
                '.full-start-new__title, .full-start-new__buttons'
            )) return;

            var text = (el.textContent || '')
                .replace(/\s+/g, ' ')
                .trim();

            if (
                text.length < 3 ||
                text.length > 90 ||
                !/\b(?:19|20)\d{2}\b/.test(text)
            ) return;

            if (el.compareDocumentPosition(title) & 4) {
                el.classList.add('mi330-header-meta-hidden');
            }
        });
    }

    function formatTime(mins) {
        if (!mins) return '';

        var h = Math.floor(mins / 60);
        var m = mins % 60;

        if (h && m) return h + ' год ' + m + ' хв';
        if (h) return h + ' год';

        return m + ' хв';
    }

    function renderMeta(container, event) {
        container.find('.plugin-meta-row').remove();

        var movie = event.data.movie || {};
        var $meta = $('<div class="plugin-meta-row"></div>');

        function addText(value) {
            if (
                value === undefined ||
                value === null ||
                value === ''
            ) return;

            if ($meta.children().length) {
                $meta.append(
                    '<span class="info-separator">•</span>'
                );
            }

            $('<div class="info-text-item"></div>')
                .text(String(value))
                .appendTo($meta);
        }

        var date = movie.release_date ||
            movie.first_air_date || '';

        addText(date ? date.substring(0, 4) : '');

        var country = '';

        if (
            movie.production_countries &&
            movie.production_countries.length
        ) {
            country = movie.production_countries[0].name ||
                movie.production_countries[0].iso_3166_1 || '';
        } else if (
            movie.origin_country &&
            movie.origin_country.length
        ) {
            country = movie.origin_country[0];
        }

        addText(country);

        var runtime = movie.runtime || (
            movie.episode_run_time &&
            movie.episode_run_time.length
                ? movie.episode_run_time[0]
                : 0
        );

        if (runtime) addText(formatTime(runtime));

        if (movie.genres && movie.genres.length) {
            addText(
                movie.genres.slice(0, 2).map(function (genre) {
                    return genre.name || '';
                }).filter(Boolean).join(', ')
            );
        }

        var $card = container.closest('.full-start-new');
        var $rates = $card.find('.full-start__rates').first();

        if (!$rates.length) {
            var $native = $card.find(
                '.rate--tmdb, .rate--imdb, .rate--kp'
            );

            if ($native.length) {
                $rates = $('<div class="full-start__rates"></div>');

                $native.each(function () {
                    $rates.append(this);
                });
            }
        }

        if ($rates.length) {
            if ($meta.children().length) {
                $meta.append(
                    '<span class="info-separator">•</span>'
                );
            }

            $rates.appendTo($meta);
        }

        container.append($meta);
    }

    /*
     * PORTRAIT POSTER SELECTION
     *
     * Priority:
     * 1. TMDB posters with iso_639_1 === null
     * 2. Standard poster from movie.poster_path
     *
     * Slideshow only uses language-free portrait posters.
     * No duplicate poster.
     * No blurred background.
     * No landscape backdrop replacement.
     */

    function getPortraitPosterUrl(movie, quality) {
        if (!movie || !movie.poster_path) return '';

        return Lampa.TMDB.image(
            '/t/p/' +
            (quality || 'w780') +
            movie.poster_path
        );
    }

    /*
     * Вибираємо всі придатні безмовні вертикальні постери.
     * Порядок сортування — рейтинг, кількість голосів
     * та близькість пропорцій до класичного формату 2:3.
     */

    function chooseLanguageFreePoster(data) {
        var posters = data &&
            data.images &&
            data.images.posters
                ? data.images.posters
                : [];

        if (!posters.length) return [];

        var candidates = posters.filter(function (item) {
            if (
                !item ||
                !item.file_path ||
                item.iso_639_1 !== null
            ) return false;

            var ratio = item.aspect_ratio || 0;

            return ratio >= 0.48 && ratio <= 0.85;
        });

        candidates.sort(function (a, b) {
            var ratioA = a.aspect_ratio || 0;
            var ratioB = b.aspect_ratio || 0;

            var ratingA = a.vote_average || 0;
            var ratingB = b.vote_average || 0;

            var votesA = a.vote_count || 0;
            var votesB = b.vote_count || 0;

            var scoreA =
                ratingA * 10 +
                Math.log(votesA + 1) -
                Math.abs(ratioA - 0.667) * 5;

            var scoreB =
                ratingB * 10 +
                Math.log(votesB + 1) -
                Math.abs(ratioB - 0.667) * 5;

            return scoreB - scoreA;
        });

        return candidates;
    }

    /*
     * Формуємо URL постера TMDB.
     */

    function getTmdbPosterUrl(poster, quality) {
        if (!poster || !poster.file_path) return '';

        return Lampa.TMDB.image(
            '/t/p/' +
            (quality || 'w780') +
            poster.file_path
        );
    }

    /*
     * Завантаження першого постера та запуск слайд-шоу.
     */

    function applyPortraitPosterUrl(
        posterPreviewUrl,
        posterFinalUrl,
        posters,
        token
    ) {
        if (!posterPreviewUrl) return;

        setFixedBackground(
            posterPreviewUrl,
            token,
            function (success) {
                if (token !== activeRenderToken) return;

                if (!success) return;

                if (posters && posters.length > 1) {
                    startPosterSlideshow(
                        posters,
                        token
                    );
                } else {
                    stopSlideshow();
                }
            },
            posterFinalUrl,
            'portrait'
        );
    }

    /*
     * Пріоритет:
     * безмовний вертикальний постер TMDB →
     * звичайний постер картки.
     *
     * Горизонтальні backdrops не використовуються.
     */

    function applyPortraitBackground(data, movie, backdrops, token) {
        /*
         * 1. Шукаємо всі безмовні вертикальні постери.
         */

        var languageFreePosters = chooseLanguageFreePoster(data);

        if (languageFreePosters.length) {
            var firstPoster = languageFreePosters[0];

            var freePreview = getTmdbPosterUrl(
                firstPoster,
                'w780'
            );

            var freeFinal = getTmdbPosterUrl(
                firstPoster,
                getBackdropQuality()
            );

            if (freePreview) {
                slideshowIndex = 0;

                applyPortraitPosterUrl(
                    freePreview,
                    freeFinal,
                    languageFreePosters,
                    token
                );

                return;
            }
        }

        /*
         * 2. Якщо безмовних постерів немає,
         * використовуємо стандартний poster_path картки.
         * Слайд-шоу в цьому випадку не запускається.
         */

        var standardPreview = getPortraitPosterUrl(
            movie,
            'w780'
        );

        var standardFinal = getPortraitPosterUrl(
            movie,
            getBackdropQuality()
        );

        if (standardPreview) {
            stopSlideshow();

            applyPortraitPosterUrl(
                standardPreview,
                standardFinal,
                [],
                token
            );
        }
    }

    /*
     * MOVIE DETAILS
     */

    function applyMovieDetailsData(data, movie, $render, token) {
        if (!isRenderValid($render, token)) return;

        applyTitleLogo(data, movie, $render, token);
        applyStudioLogo(data, movie, $render, token);

        var backdrops = [];

        if (data.images && data.images.backdrops) {
            backdrops = data.images.backdrops.filter(
                function (item) {
                    return item.aspect_ratio > 1.5 &&
                        (!item.iso_639_1 ||
                         item.iso_639_1 === 'xx');
                }
            );

            if (!backdrops.length) {
                backdrops = data.images.backdrops.filter(
                    function (item) {
                        return item.aspect_ratio > 1.5;
                    }
                );
            }

            if (backdrops.length) {
                backdrops.sort(function (a, b) {
                    return (b.vote_average || 0) -
                        (a.vote_average || 0);
                });

                backdrops = backdrops.slice(0, 15);
            }
        }

        /*
         * Використовуємо тільки вертикальні безмовні постери.
         */

        applyPortraitBackground(
            data,
            movie,
            backdrops,
            token
        );

        hideDuplicateHeaderMetadata($render);
    }

    function loadMovieDetails(movie, $render, token) {
        var id = movie.id;

        var type = (movie.name || movie.first_air_date)
            ? 'tv'
            : 'movie';

        var key = type + ':' + id;

        currentActiveId = key;

        abortDetailsRequest();

        if (detailsCache[key]) {
            applyMovieDetailsData(
                detailsCache[key],
                movie,
                $render,
                token
            );

            return;
        }

        var request = $.ajax({
            url: 'https://api.themoviedb.org/3/' +
                type +
                '/' +
                id +
                '?api_key=' +
                Lampa.TMDB.key() +
                '&append_to_response=images&include_image_language=uk,en,null',

            type: 'GET',
            dataType: 'json',
            timeout: 12000,

            success: function (data) {
                if (
                    !data ||
                    token !== activeRenderToken ||
                    currentActiveId !== key
                ) return;

                detailsCache[key] = data;

                var keys = Object.keys(detailsCache);

                if (keys.length > 100) {
                    delete detailsCache[keys[0]];
                }

                applyMovieDetailsData(
                    data,
                    movie,
                    $render,
                    token
                );
            },

            error: function () {
                if (
                    token !== activeRenderToken ||
                    currentActiveId !== key ||
                    !isRenderValid($render, token)
                ) return;

                var $title = $render.find(
                    '.full-start-new__title'
                ).first();

                if ($title.hasClass('mi-title-loading')) {
                    restoreTitleText($title, movie.title ||
                        movie.name ||
                        movie.original_title ||
                        movie.original_name ||
                        '');
                }

                /*
                 * Якщо запит TMDB не вдався,
                 * використовуємо стандартний постер картки.
                 */

                var posterUrl = getPortraitPosterUrl(movie, 'w780');
                var posterFinal = getPortraitPosterUrl(movie, getBackdropQuality());

                if (posterUrl) {
                    setFixedBackground(
                        posterUrl,
                        token,
                        null,
                        posterFinal,
                        'portrait'
                    );
                }
            }
        });

        activeDetailsRequest = request;

        request.always(function () {
            if (activeDetailsRequest === request) {
                activeDetailsRequest = null;
            }
        });
    }

    /*
     * THEME CLASS
     */

    function applyThemeToCard(card) {
        if (!card) return;

        card.setAttribute(
            'data-mi-theme',
            getTheme()
        );
    }

    function refreshActiveTheme() {
        if (activeCardElement) {
            applyThemeToCard(activeCardElement);
        }

        applyStyles();
    }

    /*
     * STYLES
     */

    function applyStyles() {
        var style = document.getElementById(
            'mobile-interface-styles'
        );

        if (!style) {
            style = document.createElement('style');
            style.id = 'mobile-interface-styles';
            document.head.appendChild(style);
        }

        var posterAnim = Lampa.Storage.get(
            'mobile_interface_animation'
        );

        var uiAnim = Lampa.Storage.get(
            'mobile_interface_ui_anim'
        );

        var effect = Lampa.Storage.get(
            'mobile_interface_ui_anim_effect',
            'cinematic'
        );

        var logoHeight = Lampa.Storage.get(
            'mobile_interface_logo_size_v2',
            '125'
        );

        var showTagline = Lampa.Storage.get(
            'mobile_interface_show_tagline'
        );

        var gap = Lampa.Storage.get(
            'mobile_interface_blocks_gap',
            '8px'
        );

        var ratingSize = Lampa.Storage.get(
            'mobile_interface_ratings_size',
            '0.45em'
        );

        var effects = [
            'fluid',
            'cyber',
            'cinematic',
            'elastic',
            'minimal'
        ];

        if (effects.indexOf(effect) === -1) {
            effect = 'cinematic';
        }

        var timing = effect === 'elastic'
            ? 'cubic-bezier(0.34,1.56,0.64,1)'
            : 'cubic-bezier(0.16,1,0.3,1)';

        var enter = uiAnim
            ? 'animation:anim_' + effect + ' .8s ' +
              timing + ' both;'
            : '';

        var css = '';

        css += '@keyframes kenBurnsEffect{0%{transform:scale(1)}50%{transform:scale(1.075)}100%{transform:scale(1)}}';

        css += '@keyframes anim_fluid{0%{opacity:0;transform:translate3d(0,22px,0) scale(.97);filter:blur(7px)}100%{opacity:1;transform:none;filter:blur(0)}}';

        css += '@keyframes anim_cyber{0%{opacity:0;transform:translate3d(-24px,0,0);filter:brightness(1.4)}100%{opacity:1;transform:none;filter:brightness(1)}}';

        css += '@keyframes anim_cinematic{0%{opacity:0;transform:translate3d(0,18px,0) scale(1.025);filter:blur(6px)}100%{opacity:1;transform:none;filter:blur(0)}}';

        css += '@keyframes anim_elastic{0%{opacity:0;transform:scale(.88)}75%{opacity:1;transform:scale(1.025)}100%{opacity:1;transform:scale(1)}}';

        css += '@keyframes anim_minimal{0%{opacity:0;transform:translateY(9px)}100%{opacity:1;transform:translateY(0)}}';

        /*
         * 3D LOGO REVEAL
         */

        css += '@keyframes miLogoPremiumReveal{0%{opacity:0;transform:perspective(700px) translate3d(0,22px,-75px) rotateX(19deg) rotateY(-5deg) scale(.84);filter:blur(5px) brightness(.72) drop-shadow(0 2px 5px rgba(0,0,0,.5));}55%{opacity:1;transform:perspective(700px) translate3d(0,-3px,28px) rotateX(-3deg) rotateY(1deg) scale(1.035);filter:blur(0) brightness(1.12) drop-shadow(0 8px 13px rgba(0,0,0,.75)) drop-shadow(0 0 12px rgba(255,255,255,.2));}78%{transform:perspective(700px) translate3d(0,1px,18px) rotateX(1deg) scale(.995);}100%{opacity:1;transform:perspective(700px) translate3d(0,0,24px) rotateX(0) rotateY(0) scale(1);filter:blur(0) brightness(1) drop-shadow(0 9px 16px rgba(0,0,0,.9)) drop-shadow(0 0 7px rgba(255,255,255,.18)) drop-shadow(0 0 20px rgba(255,255,255,.09));}}';

        /*
         * BASE MOBILE LAYOUT
         */

        css += '@media screen and (max-width:600px){';

        css += '.mi-fixed-background{position:fixed!important;inset:0!important;width:100%!important;height:100vh!important;height:100dvh!important;overflow:hidden!important;pointer-events:none!important;z-index:0!important;background:#050608!important;}';

        /*
         * MAIN BACKGROUND IMAGES
         *
         * Два img потрібні тільки для плавного
         * переходу між різними постерами.
         * Жодного дублювання одного постера.
         */

        css += '.mi-fixed-background__image{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:cover!important;object-position:center center!important;opacity:0;transition:opacity .55s cubic-bezier(.22,.61,.36,1)!important;filter:saturate(1.07) contrast(1.05);will-change:opacity;backface-visibility:hidden;-webkit-backface-visibility:hidden;z-index:1!important;}';

        css += '.mi-fixed-background__image.mi-portrait{object-fit:cover!important;object-position:center center!important;transform-origin:center center!important;}';

        css += '.mi-fixed-background__image.mi-landscape{object-fit:cover!important;object-position:center 35%!important;}';

        css += '.mi-fixed-background__image.mi-kenburns{animation:kenBurnsEffect var(--mi-kenburns-duration,28s) ease-in-out infinite;}';

        css += '.mi-fixed-background__image.visible{opacity:1!important;}';

        /*
         * SCROLL EFFECT OVERLAY
         */

        css += '.mi-fixed-background__scroll-effect{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;z-index:2!important;pointer-events:none!important;background:rgba(0,0,0,var(--mi-scroll-dark,0))!important;-webkit-backdrop-filter:blur(var(--mi-scroll-blur,0px));backdrop-filter:blur(var(--mi-scroll-blur,0px));}';

        /*
         * ADAPTIVE LANDSCAPE BACKGROUND CROPPING
         */

        css += '.mi-fixed-background__image.mi-landscape{object-position:center 35%!important;}';

        css += '@media (max-aspect-ratio:3/5){.mi-fixed-background__image.mi-landscape{object-position:center 30%!important;transform-origin:center 35%;}}';

        css += '@media (min-aspect-ratio:3/5) and (max-aspect-ratio:4/5){.mi-fixed-background__image.mi-landscape{object-position:center 38%!important;}}';

        css += '@media (min-aspect-ratio:4/5) and (max-aspect-ratio:1/1){.mi-fixed-background__image.mi-landscape{object-position:center 42%!important;}}';

        css += '@media (min-aspect-ratio:1/1){.mi-fixed-background__image.mi-landscape{object-position:center center!important;}}';

        css += '@media (min-width:430px) and (max-width:600px){.mi-fixed-background__image.mi-landscape{object-position:center 40%!important;}}';

        /*
         * GRADIENT
         */

        css += '.mi-fixed-background__gradient{position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(180deg,rgba(5,7,11,.18) 0%,rgba(5,7,11,.08) 18%,rgba(5,7,11,.12) 34%,rgba(5,7,11,.30) 49%,rgba(5,7,11,.66) 68%,rgba(5,7,11,.91) 85%,#050608 100%),radial-gradient(ellipse at 50% 40%,rgba(5,7,11,0) 0%,rgba(5,7,11,.12) 56%,rgba(5,7,11,.42) 100%);}';

        /*
         * CARD BASE
         */

        css += '.full-start-new{position:relative!important;z-index:1!important;isolation:isolate;background:transparent!important;}';

        css += '.full-start-new .full-start__reactions,.full-start-new [class*="reactions"]{display:none!important;}';

        css += '.full-start-new .mi330-header-meta-hidden{display:none!important;}';

        css += '.full-start-new .full-start__age,.full-start-new .full-start-new__age,.full-start-new [class*="age"],.full-start-new [class*="pg"]{display:none!important;}';

        css += '.full-start-new .full-start-new__status,.full-start-new .full-start__status,.full-start-new .full-start-new__details,.full-start-new .full-start__info{display:none!important;}';

        css += '.full-start-new .full-start-new__poster{position:relative!important;height:62vh!important;height:62dvh!important;min-height:370px;overflow:hidden!important;background:transparent!important;z-index:1!important;}';

        css += '.full-start-new .full-start-new__poster img{opacity:0!important;visibility:hidden!important;}';

        css += '.full-start-new .full-start-new__poster:after{display:none!important;}';

        /*
         * 3D PERSPECTIVE
         */

        css += '.full-start-new .full-start-new__right{position:relative!important;z-index:3!important;display:flex!important;flex-direction:column!important;align-items:center!important;gap:' + gap + '!important;padding:0 14px!important;margin-top:-168px!important;background:transparent!important;perspective:700px;-webkit-perspective:700px;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;}';

        /*
         * STUDIO LOGO
         */

        css += '.full-start-new .studio-header-brand{' + enter + 'animation-delay:.04s;order:1;width:100%;display:flex;justify-content:center;align-items:center;margin:0 0 2px!important;min-height:24px;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;}';

        css += '.full-start-new .studio-header-brand img{display:block;height:auto!important;width:auto!important;max-height:23px!important;max-width:145px!important;object-fit:contain!important;opacity:.98;transform:perspective(600px) translateZ(22px) rotateX(3deg);transform-style:preserve-3d;backface-visibility:hidden;-webkit-backface-visibility:hidden;filter:drop-shadow(0 3px 2px rgba(0,0,0,.85)) drop-shadow(0 6px 8px rgba(0,0,0,.65)) drop-shadow(0 0 5px rgba(255,255,255,.17)) drop-shadow(0 0 13px rgba(255,255,255,.08));}';

        css += '.full-start-new .studio-header-brand img.is-dark-logo{filter:brightness(0) invert(1) drop-shadow(0 3px 2px rgba(0,0,0,.85)) drop-shadow(0 6px 8px rgba(0,0,0,.65)) drop-shadow(0 0 6px rgba(255,255,255,.15))!important;}';

        /*
         * DYNAMIC TITLE LOGO
         */

        css += '.full-start-new .full-start-new__title{' + enter + 'animation-delay:.1s;order:2;width:100%!important;max-width:100%!important;min-width:0!important;min-height:60px;display:flex!important;justify-content:center!important;align-items:center!important;margin:0!important;overflow:visible!important;text-align:center!important;transition:margin .35s ease,min-height .35s ease;perspective:700px;-webkit-perspective:700px;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;backface-visibility:visible;-webkit-backface-visibility:visible;box-sizing:border-box!important;}';

        /*
         * FIXED LOGO DIMENSIONS
         */

        css += '.full-start-new .full-start-new__title img{display:block!important;width:auto!important;height:auto!important;min-width:0!important;max-width:82vw!important;max-height:' + logoHeight + 'px!important;object-fit:contain!important;object-position:center center!important;margin:0 auto!important;flex:0 1 auto!important;box-sizing:border-box!important;transform:perspective(700px) translateZ(24px);transform-style:preserve-3d;-webkit-transform-style:preserve-3d;transform-origin:center center;backface-visibility:hidden;-webkit-backface-visibility:hidden;will-change:transform,filter,opacity;filter:drop-shadow(0 2px 1px rgba(255,255,255,.12)) drop-shadow(0 4px 2px rgba(0,0,0,.7)) drop-shadow(0 8px 12px rgba(0,0,0,.85)) drop-shadow(0 0 7px rgba(255,255,255,.18)) drop-shadow(0 0 20px rgba(255,255,255,.09));}';

        /*
         * 3D REVEAL
         */

        css += '.full-start-new .full-start-new__title.mi-logo-ready img{animation:miLogoPremiumReveal .95s cubic-bezier(.2,.75,.25,1) both;}';

        css += '.full-start-new .full-start-new__title.mi-logo-wide{min-height:76px;margin-top:7px!important;margin-bottom:1px!important;}';

        css += '.full-start-new .full-start-new__title.mi-logo-wide img{max-width:86vw!important;max-height:' + logoHeight + 'px!important;}';

        css += '.full-start-new .full-start-new__title.mi-logo-tall{min-height:105px;margin-top:-8px!important;margin-bottom:0!important;}';

        css += '.full-start-new .full-start-new__title.mi-logo-tall img{max-height:calc(' + logoHeight + 'px * 1.18)!important;max-width:60vw!important;}';

        css += '.full-start-new .full-start-new__title.mi-logo-standard{min-height:65px;margin-top:0!important;}';

        /*
         * LOADING
         */

        css += '.full-start-new .full-start-new__title.mi-title-loading{visibility:hidden!important;min-height:60px!important;}';

        /*
         * FALLBACK TITLE
         */

        css += '.full-start-new .mi-title-fallback{display:block;width:100%;font-size:27px!important;line-height:1.13!important;font-weight:800!important;letter-spacing:.015em;text-align:center!important;text-transform:uppercase!important;color:#fff!important;text-shadow:0 3px 15px rgba(0,0,0,.95),0 1px 3px rgba(0,0,0,.9);padding:5px 8px;box-sizing:border-box;overflow-wrap:anywhere;}';

        /*
         * TAGLINE
         */

        css += '.full-start-new .full-start-new__tagline{' + enter + 'animation-delay:.17s;order:3;display:' + (showTagline ? 'block' : 'none') + '!important;max-width:90%;margin:1px 0 2px!important;text-align:center!important;font-family:Georgia,serif!important;font-size:.91em!important;line-height:1.5!important;font-style:italic!important;font-weight:400!important;letter-spacing:.025em;color:rgba(255,255,255,.82)!important;text-shadow:0 2px 12px rgba(0,0,0,.95);transform:translateZ(12px);transform-style:preserve-3d;}';

        /*
         * METADATA
         */

        css += '.full-start-new .plugin-meta-row{' + enter + 'animation-delay:.23s;order:4;width:100%;display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:7px 9px;margin:4px 0 0!important;padding:3px 0;box-sizing:border-box;background:transparent!important;border:none!important;box-shadow:none!important;font-family:Inter,-apple-system,system-ui,sans-serif;font-size:calc(' + ratingSize + ' * 2.25);line-height:1.5;color:rgba(255,255,255,.94);text-shadow:0 1px 6px rgba(0,0,0,.95);transform:translateZ(9px);transform-style:preserve-3d;backface-visibility:hidden;-webkit-backface-visibility:hidden;}';

        css += '.full-start-new .plugin-meta-row .info-text-item{font-size:.88em;font-weight:500;text-align:center;letter-spacing:.025em;opacity:.96;}';

        css += '.full-start-new .plugin-meta-row .info-separator{display:inline-block;width:1px;height:11px;background:rgba(255,255,255,.42);margin:0 1px;font-size:0;}';

        css += '.full-start-new .plugin-meta-row .full-start__rates{display:inline-flex!important;align-items:center;justify-content:center;gap:9px;margin:0!important;padding:0!important;background:none!important;}';

        css += '.full-start-new .plugin-meta-row .rate--tmdb,.full-start-new .plugin-meta-row .rate--imdb,.full-start-new .plugin-meta-row .rate--kp{display:inline-flex!important;align-items:center;margin:0!important;padding:0!important;font-size:.9em!important;white-space:nowrap!important;}';

        /*
         * BUTTONS
         */

        css += '.full-start-new .full-start-new__buttons{' + enter + 'animation-delay:.31s;order:6;display:flex!important;justify-content:space-around!important;align-items:center!important;gap:7px;width:100%!important;padding:3px 0 0!important;box-sizing:border-box!important;margin:7px 0 0!important;background:transparent!important;border:none!important;box-shadow:none!important;transform:translateZ(5px);transform-style:preserve-3d;backface-visibility:hidden;-webkit-backface-visibility:hidden;}';

        css += '.full-start-new .full-start__button{position:relative;overflow:hidden;background:transparent!important;border:1px solid transparent!important;border-radius:12px!important;box-shadow:none!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;flex:1 1 0!important;min-width:0!important;min-height:54px;padding:8px 2px!important;transition:transform .22s ease,opacity .22s ease;opacity:.9;}';

        css += '.full-start-new .full-start__button:before{display:none!important;content:none!important;}';

        css += '.full-start-new .full-start__button:active{transform:scale(.94);background:rgba(255,255,255,.075)!important;opacity:1;}';

        css += '.full-start-new .full-start__button svg,.full-start-new .full-start__button img{position:relative;z-index:1;width:22px!important;height:22px!important;margin:0 0 5px!important;fill:#fff!important;filter:drop-shadow(0 2px 5px rgba(0,0,0,.65));}';

        css += '.full-start-new .full-start__button span{position:relative;z-index:1;font-size:8px!important;line-height:1.2!important;text-transform:uppercase!important;opacity:.8!important;font-weight:650;letter-spacing:.065em;text-shadow:0 1px 5px rgba(0,0,0,.8);}';

        /*
         * THEME: NETFLIX
         */

        css += '.full-start-new[data-mi-theme="netflix"] .full-start-new__right{gap:6px!important;margin-top:-145px!important;padding-left:18px!important;padding-right:18px!important;}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start-new__title{min-height:58px;margin-top:0!important;}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start-new__title img{max-width:82vw!important;max-height:' + Math.min(parseInt(logoHeight, 10) || 125, 145) + 'px!important;}';

        css += '.full-start-new[data-mi-theme="netflix"] .plugin-meta-row{margin-top:7px!important;gap:6px 8px;font-size:calc(' + ratingSize + ' * 2.35);}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start-new__buttons{margin-top:10px!important;gap:9px;}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start__button{background:rgba(255,255,255,.10)!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:8px!important;backdrop-filter:blur(8px);min-height:58px;}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start__button:first-child{background:rgba(255,255,255,.94)!important;color:#111!important;}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start__button:first-child svg{filter:none!important;fill:#111!important;}';

        css += '.full-start-new[data-mi-theme="netflix"] .full-start__button:first-child span{color:#111!important;text-shadow:none!important;opacity:1!important;}';

        /*
         * THEME: MINIMAL
         */

        css += '.full-start-new[data-mi-theme="minimal"] .full-start-new__right{gap:5px!important;margin-top:-155px!important;}';

        css += '.full-start-new[data-mi-theme="minimal"] .full-start-new__title{min-height:54px;}';

        css += '.full-start-new[data-mi-theme="minimal"] .full-start-new__title img{max-height:calc(' + logoHeight + 'px * .85)!important;max-width:78vw!important;filter:drop-shadow(0 3px 10px rgba(0,0,0,.8)) drop-shadow(0 0 5px rgba(255,255,255,.13)) drop-shadow(0 0 12px rgba(255,255,255,.07));}';

        css += '.full-start-new[data-mi-theme="minimal"] .studio-header-brand img{max-height:19px!important;opacity:.82;}';

        css += '.full-start-new[data-mi-theme="minimal"] .plugin-meta-row{opacity:.82;font-size:calc(' + ratingSize + ' * 2.05);margin-top:2px!important;}';

        css += '.full-start-new[data-mi-theme="minimal"] .full-start-new__buttons{margin-top:3px!important;}';

        css += '.full-start-new[data-mi-theme="minimal"] .full-start__button{min-height:48px;opacity:.78;}';

        /*
         * THEME: CLASSIC
         */

        css += '.full-start-new[data-mi-theme="classic"] .full-start-new__right{gap:9px!important;margin-top:-130px!important;}';

        css += '.full-start-new[data-mi-theme="classic"] .full-start-new__title{min-height:65px;}';

        css += '.full-start-new[data-mi-theme="classic"] .full-start-new__title img{max-height:' + logoHeight + 'px!important;max-width:82vw!important;}';

        css += '.full-start-new[data-mi-theme="classic"] .full-start-new__buttons{justify-content:center!important;gap:9px!important;}';

        css += '.full-start-new[data-mi-theme="classic"] .full-start__button{background:rgba(0,0,0,.12)!important;border:1px solid rgba(255,255,255,.10)!important;border-radius:10px!important;}';

        css += '.full-start-new[data-mi-theme="classic"] .mi-fixed-background__gradient{opacity:.92;}';

        /*
         * RESPONSIVE HEIGHTS
         */

        css += '@media (max-height:700px){.full-start-new .full-start-new__poster{height:56vh!important;height:56dvh!important;min-height:310px;}.full-start-new .full-start-new__right{margin-top:-145px!important;}}';

        css += '@media (min-height:850px) and (max-width:600px){.full-start-new .full-start-new__poster{height:65vh!important;height:65dvh!important;min-height:440px;}.full-start-new .full-start-new__right{margin-top:-180px!important;}}';

        css += '@media (max-width:360px){.full-start-new .full-start-new__right{padding-left:9px!important;padding-right:9px!important;}.full-start-new .full-start-new__title img{max-width:82vw!important;}.full-start-new .mi-title-fallback{font-size:23px!important;}.full-start-new .full-start__button span{font-size:7px!important;}}';

        css += '}';

        /*
         * REDUCED MOTION
         */

        css += '@media (prefers-reduced-motion:reduce){.mi-fixed-background__image,.full-start-new *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;}}';

        style.textContent = css;

        updateBackgroundAnimation();
    }

    /*
     * INITIALIZATION
     */

    function init() {
        startDomObserver();

        Lampa.Listener.follow('activity', function () {
            checkActiveActivity();

            setTimeout(function () {
                checkActiveActivity();
            }, 100);
        });

        Lampa.Listener.follow('full', function (event) {
            if (
                event.type === 'destroy' ||
                event.type === 'onBeforeDestroy'
            ) {
                cleanupActiveCard(true);
                return;
            }

            if (
                !isMobile() ||
                (event.type !== 'complite' &&
                 event.type !== 'complete')
            ) return;

            if (
                !event.data ||
                !event.data.movie ||
                !event.object ||
                !event.object.activity
            ) return;

            var token = ++activeRenderToken;

            var movie = event.data.movie;
            var $render = event.object.activity.render();

            if (!$render || !$render.length) {
                cleanupActiveCard(false);
                return;
            }

            var card = $render.find(
                '.full-start-new'
            ).first()[0] ||
                ($render.hasClass('full-start-new')
                    ? $render[0]
                    : $render[0]);

            createFixedBackground(card);
            applyThemeToCard(card);

            prepareTitleLogo($render, movie);

            if (window.lampa_settings) {
                window.lampa_settings.blur_poster = false;
            }

            renderMeta(
                $render.find('.full-start-new__right'),
                event
            );

            hideDuplicateHeaderMetadata($render);

            loadMovieDetails(movie, $render, token);
        });
    }

    /*
     * SETTINGS
     */

    function setupSettings() {
        Lampa.SettingsApi.addComponent({
            component: 'mobile_interface',
            name: 'Мобільний інтерфейс',
            icon: '<svg height="36" viewBox="0 0 24 24" width="36" xmlns="http://www.w3.org/2000/svg"><path d="M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z" fill="white"/></svg>'
        });

        function add(name, type, values, label, callback) {
            var item = settings.filter(function (x) {
                return x.id === name;
            })[0];

            if (!item) return;

            var param = {
                name: name,
                type: type,
                default: item.value
            };

            if (values) {
                param.values = values;
            }

            Lampa.SettingsApi.addParam({
                component: 'mobile_interface',
                param: param,
                field: {
                    name: label
                },
                onChange: callback || applyStyles
            });
        }

        add(
            'mobile_interface_theme',
            'select',
            {
                cinematic: 'Cinematic — кінематографічний',
                netflix: 'Netflix — преміальний',
                minimal: 'Minimal — мінімалістичний',
                classic: 'Classic — класичний'
            },
            'Режим оформлення картки',
            refreshActiveTheme
        );

        add(
            'mobile_interface_animation',
            'trigger',
            null,
            'Зум-ефект фону (Ken Burns)',
            function () {
                applyStyles();
                updateBackgroundAnimation();
            }
        );

        add(
            'mobile_interface_ui_anim',
            'trigger',
            null,
            'Плавна анімація появи елементів'
        );

        add(
            'mobile_interface_ui_anim_effect',
            'select',
            {
                fluid: 'Apple Fluid',
                cyber: 'Cyber Neon',
                cinematic: 'Cinematic Depth',
                elastic: 'Elastic Spring',
                minimal: 'Minimal Fade'
            },
            'Стиль анімації появи'
        );

        add(
            'mobile_interface_slideshow',
            'trigger',
            null,
            'Автозміна вертикальних постерів',
            restartActiveSlideshow
        );

        add(
            'mobile_interface_slideshow_time',
            'select',
            {
                '10000': '10 сек',
                '15000': '15 сек',
                '20000': '20 сек'
            },
            'Інтервал зміни постера',
            restartActiveSlideshow
        );

        add(
            'mobile_interface_slideshow_quality',
            'select',
            {
                w500: '500 px — економна',
                w780: '780 px — стандартна',
                w1280: '1280 px — висока',
                original: 'Original — максимальна'
            },
            'Якість постерів слайд-шоу',
            restartActiveSlideshow
        );

        add(
            'mobile_interface_logo_quality',
            'select',
            {
                w300: '300 px — економна',
                w500: '500 px — стандартна',
                w780: '780 px — висока',
                original: 'Original — максимальна'
            },
            'Якість логотипа назви фільму',
            function () {
                // Логотип оновиться при наступному відкритті картки.
            }
        );

        add(
            'mobile_interface_logo_size_v2',
            'select',
            {
                '125': 'Малий',
                '150': 'Середній',
                '180': 'Стандартний',
                '210': 'Великий'
            },
            'Висота логотипу тайтлу',
            applyStyles
        );

        add(
            'mobile_interface_show_tagline',
            'trigger',
            null,
            'Відображати слоган'
        );

        add(
            'mobile_interface_blocks_gap',
            'select',
            {
                '8px': 'Компактний',
                '12px': 'Стандартний',
                '18px': 'Просторий',
                '24px': 'Панорамний'
            },
            'Відступи між блоками'
        );

        add(
            'mobile_interface_ratings_size',
            'select',
            {
                '0.4em': 'Дрібний',
                '0.45em': 'Звичайний',
                '0.5em': 'Великий',
                '0.55em': 'Дуже великий'
            },
            'Розмір шрифту інфо-блоків'
        );

        add(
            'mobile_interface_studios',
            'trigger',
            null,
            'Показувати логотип студії',
            function () {
                applyStyles();
            }
        );
    }

    /*
     * START
     */

    function startPlugin() {
        if (started) return;

        started = true;

        applyStyles();
        setupSettings();
        init();

        console.log(
            '[MOB_INTERFACE] 3.3.8 Portrait Poster Slideshow initialized'
        );
    }

    if (window.appready) {
        startPlugin();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') {
                startPlugin();
            }
        });
    }

})();
