        // ==========================================
        // GLOBAL VARIABLES
        // ==========================================
        const SUPABASE_URL = 'https://fwzffqwjprjuwidkrckb.supabase.co';
        const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3emZmcXdqcHJqdXdpZGtyY2tiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDgwMTMwNzMsImV4cCI6MjA2MzU4OTA3M30.p3b_pshzTN-G3QTKE91b5TGBZJwSRZTEOClXN5JEl6I';
        let supabaseClient;
        let currentModelClipFilter = null;
        let masterTagsList = []; 
        let currentPlayingYTClipId = null;
        let selectedModalTags = new Set();
        let newMediaSelectedTags = new Set();
        let newModelSelectedTags = new Set();
        let editModelSelectedTags = new Set();
        let customModelTags = new Set(); // tags created in-session that don't yet exist in any card
        let currentActiveModelData = null;
        let pickerTargetType = null;
        let allLoadedCards = [];
        let savedGalleryScrollPosition = 0; 
        
        let currentMinRating = 0, currentMaxRating = 100;
        let activeSiteFilter = null; // null = show only unassigned models
        let currentMinFace = 0, currentMinChest = 0, currentMinGlutes = 0, currentMinPuss = 0;
        let currentMinSkillBj = 0, currentMinSkillRide = 0, currentMinSkillDoggy = 0, currentMinSkillMissionary = 0, currentMinSkillRevcowgirl = 0, currentMinSkillMoanheat = 0;

        let globalAssetsList = [];
        let isGlobalViewer = false;
        let lightboxMediaList = [], currentLightboxIndex = 0, isClipViewer = false;
        
        let currentZoom = 1, isPanning = false, panStartX = 0, panStartY = 0, panTranslateX = 0, panTranslateY = 0;
        let runwayCurrentIndex = 0, runwayMode = 'main', runwayPanelMode = 'images', currentRunwayItems = [], runwayActiveLetter = 'All';
        let runwaySiteFilter = null; // null = show only models with no site assigned
        let galleryActiveLetter = 'All'; 
        let isGalleryVideoMode = false; 
        
        let audioPlayer = new Audio();
        let runwayAudioPlayer = new Audio();
        runwayAudioPlayer.loop = true;
        let isRunwayAudioPlaying = false;

        let allLoadedWaves = []; 
        let currentWaveIndex = -1; 
        let waveDeleteConfirmTimeout; 
        let isPlayerMinimized = false;
        let editingMoanIndex = -1;
        let editingWaveId = null;
        let _moanAddTags = [], _moanEditTags = [], _waveAddTags = [], _waveEditTags = [];
        let allKnownMoanTags = new Set(); // persistent tag library
        let selectedClipCategoryIds = []; // multi-category selection for upload/edit form

        let currentClipSiteFilter = null; // null = show all sites
        let isAddingClip = false, deleteConfirmTimeout;
        let currentlyPlayingAudio = null;
        let saveRatingsTimeout;

        // INFINITE CANVAS STATE
        let infiniteItems = [];
        let infX = 0, infY = 0, infScale = 1;
        let isInfDragging = false;
        let infStartX = 0, infStartY = 0;
        let canvasDragDistance = 0; 
        let isItemDragging = false;
        let draggedItem = null;
        let draggedItemEl = null;
        let itemDragStartX = 0;
        let itemDragStartY = 0;
        let activeVisibleItems = new Map();
        const INF_ITEM_WIDTH = 250;
        const INF_ITEM_HEIGHT = INF_ITEM_WIDTH * (5/4);

        // YOUTUBE CLIPS GLOBALS
        let clipCategories = [];
        let ytGlobalClips = [];
        let currentCategoryFilter = null;
        let ytClipsPage = 0;
        const YT_CLIPS_PER_PAGE = 15;
        let isFetchingClips = false;
        let hasMoreClips = true;

        function toggleTheme() {
            const isDark = document.documentElement.classList.contains('dark');
            if (isDark) {
                document.documentElement.classList.remove('dark'); localStorage.setItem('theme', 'light');
            } else {
                document.documentElement.classList.add('dark'); localStorage.setItem('theme', 'dark');
            }
        }

