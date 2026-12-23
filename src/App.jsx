import { onGreetingResume, writeGreeting } from './writeGreeting';
import SilkWaves from './SilkWaves';
import './softGlass.css';
import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import {
  ChefHat,
  ShoppingCart,
  History,
  Calendar,
  PieChart,
  Plus,
  Trash2,
  Check,
  X,
  Utensils,
  Award,
  CalendarPlus,
  Trophy,
  Edit2,
  Save,
  Search,
  AlertCircle,
  Home,
  Settings,
  ChevronRight,
  ShoppingBag,
  Clock3,
  Database,
  Leaf,
  Apple,
  Milk,
  Beef,
  Wheat,
  Soup,
  CupSoda,
  Candy,
  HeartPulse,
  Package,
  MoreHorizontal
} from 'lucide-react';

// --- Firebase Imports ---
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  getDocsFromServer,
  serverTimestamp,
  runTransaction,
  writeBatch
} from 'firebase/firestore';
import {
  chooseMergedItem,
  findDuplicateGroups,
  findItemSuggestions,
  findSemanticMatch,
  inferItemCategory,
  inferPreferredCategory,
  itemSimilarity,
  normalizeItemName,
} from './itemMatching';
import { addShoppingIngredients, recipeIngredientCategory } from './recipeIngredients';
import { buildShoppingAnalytics, eventYear, getDailyShoppingInsight, isOpenTripItem } from './shoppingAnalytics';

// --- Firebase Configuration ---
const getFirebaseConfig = () => {
  // 1. Try Canvas Preview Environment (Injected by system)
  if (typeof globalThis.__firebase_config !== 'undefined') {
    return JSON.parse(globalThis.__firebase_config);
  }

  // 2. Try Vite Environment Variables (Standard for Vercel + Vite)
  try {
    if (import.meta.env && import.meta.env.VITE_FIREBASE_API_KEY) {
      return {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      };
    }
  } catch {
    // Ignore errors if not in a Vite environment
  }

  // 3. Hardcoded Fallback
  return {
      apiKey: "AIzaSyClZXzh2kdD8pCbNaW6EDRUENERrIYOakU",
      authDomain: "our-grocery-app--muc-kitchen.firebaseapp.com",
      projectId: "our-grocery-app--muc-kitchen",
      storageBucket: "our-grocery-app--muc-kitchen.firebasestorage.app",
      messagingSenderId: "167242896960",
      appId: "1:167242896960:web:12ee5a8f54f78b496571a5"
  };
};

const firebaseConfig = getFirebaseConfig();
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const usesPreviewData = import.meta.env.VITE_GROCERY_PREVIEW_DATA === true;
const appId = usesPreviewData ? 'preview-recipe-link'
  : typeof globalThis.__app_id !== 'undefined' ? globalThis.__app_id : 'default-app-id';

// --- Constants ---
const DEFAULT_CATEGORIES = [
  { id: 'veggies', name: 'Veggies', icon: Leaf },
  { id: 'herbs', name: 'Herbs', icon: Leaf },
  { id: 'fruit', name: 'Fruit', icon: Apple },
  { id: 'dairy', name: 'Dairy, Eggs & Alternatives', icon: Milk },
  { id: 'meat', name: 'Meat & Fish', icon: Beef },
  { id: 'pasta', name: 'Bread, Pasta & Grains', icon: Wheat },
  { id: 'sauces', name: 'Sauces, Spices & Cans', icon: Soup },
  { id: 'drinks', name: 'Drinks', icon: CupSoda },
  { id: 'sweets', name: 'Sweets & Snacks', icon: Candy },
  { id: 'household', name: 'Household', icon: Home },
  { id: 'toiletries', name: 'Toiletries & Health', icon: HeartPulse },
  { id: 'other', name: 'Other', icon: Package },
];

const formatQuantity = (item) => {
  const value = Math.max(0.01, Number(item.quantityValue || item.quantity || 1));
  const unit = item.quantityUnit || 'x';
  return unit === 'x' ? `${value}×` : `${value}${unit}`;
};

const getHomeGreeting = (now = new Date()) => {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

// --- Helper Components ---

const Modal = ({ isOpen, onClose, title, children, bottomSheet = false }) => {
  const [sheetHeight, setSheetHeight] = useState(78);
  const dragState = useRef(null);
  const titleId = useId();
  if (!isOpen) return null;
  const startDrag = (event) => {
    dragState.current = { y: event.clientY, height: sheetHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event) => {
    if (!dragState.current) return;
    const delta = ((dragState.current.y - event.clientY) / window.innerHeight) * 100;
    setSheetHeight(Math.min(94, Math.max(44, dragState.current.height + delta)));
  };
  const endDrag = () => {
    if (sheetHeight < 58) setSheetHeight(48);
    else if (sheetHeight < 84) setSheetHeight(74);
    else setSheetHeight(94);
    dragState.current = null;
  };
  return (
    <div className={`fixed inset-0 z-[100] flex ${bottomSheet ? 'items-end' : 'items-center justify-center p-4'} bg-black/30 backdrop-blur-sm animate-fade-in`}>
      <div style={bottomSheet ? { height: `${sheetHeight}dvh`, maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 8px)' } : undefined} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`glass-surface glass-dialog w-full max-w-md min-h-0 flex flex-col animate-slide-up ${bottomSheet ? 'rounded-t-[2rem]' : 'rounded-2xl max-h-[85vh]'}`}>
        {bottomSheet && <button type="button" aria-label="Resize Add Item sheet" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} className="h-7 shrink-0 touch-none cursor-ns-resize"><span className="block w-10 h-1.5 bg-gray-300 rounded-full mx-auto" /></button>}
        <div className="glass-dialog-title flex justify-between items-center gap-3 px-4 py-2 shrink-0">
          <h2 id={titleId} className="text-xl font-bold break-words min-w-0">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} disabled={!onClose} className="glass-circle">
            <X size={20} />
          </button>
        </div>
        <div className="glass-dialog-body p-4 min-h-0 overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};

const CategoryBadge = ({ categoryId, compact = false }) => {
  const defaultCat = DEFAULT_CATEGORIES.find(c => c.id === categoryId);
  const label = defaultCat?.name || categoryId || 'Other';
  const Icon = defaultCat?.icon || Package;
  const width = compact ? 'min-w-0 max-w-[38%]' : 'max-w-[180px]';

  return (
    <span title={label} className={`category-accent inline-flex items-center gap-1 align-middle border text-xs px-2 py-1 rounded-full font-medium ${width}`}>
      <Icon size={12} className="shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
};

const PodiumStep = ({ rank, recipe, height, color, textColor }) => (
  <div className="flex flex-col items-center justify-end group relative flex-1">
    {recipe && (
      <div className="absolute -top-8 bg-black/80 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
        {recipe.count} times
      </div>
    )}
    <div className={`text-[10px] font-medium text-white/90 mb-1 text-center truncate w-full px-1 ${!recipe ? 'opacity-0' : ''}`}>
      {recipe ? recipe.name : '-'}
    </div>
    <div className={`w-full max-w-[60px] ${height} ${color} rounded-t-lg flex items-start justify-center pt-2 shadow-inner border-t border-white/10 transition-all hover:brightness-110`}>
      <span className={`font-bold ${textColor} text-sm`}>{rank}</span>
    </div>
  </div>
);

// New Component for Editable Recipe Details
const RecipeDetailContent = ({ recipe, onUpdate, onAddIngredients }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [shoppingStatus, setShoppingStatus] = useState('');
  const [isAddingIngredients, setIsAddingIngredients] = useState(false);
  const [editedName, setEditedName] = useState(recipe.name);
  const [editedIngredients, setEditedIngredients] = useState(
    recipe.ingredients.map(i => ({ 
      name: i.name, 
      category: i.category || 'other' 
    }))
  );
  const [editedInstructions, setEditedInstructions] = useState(recipe.instructions || '');

  const handleSave = () => {
    const ingredientsList = editedIngredients
      .filter(l => l.name.trim().length > 0)
      .map(l => ({ name: l.name.trim(), category: l.category, isDone: false }));
      
    onUpdate(recipe.id, {
      name: editedName,
      ingredients: ingredientsList,
      instructions: editedInstructions
    });
    setIsEditing(false);
  };

  const updateIngredient = (index, field, value) => {
    const newIngredients = [...editedIngredients];
    newIngredients[index] = { ...newIngredients[index], [field]: value };
    setEditedIngredients(newIngredients);
  };

  const addIngredient = () => {
    setEditedIngredients([...editedIngredients, { name: '', category: 'other' }]);
  };

  const removeIngredient = (index) => {
    const newIngredients = editedIngredients.filter((_, i) => i !== index);
    setEditedIngredients(newIngredients);
  };

  if (isEditing) {
    return (
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-bold text-gray-500 uppercase mb-1">Recipe Name</label>
          <input 
            type="text" 
            value={editedName} 
            onChange={(e) => setEditedName(e.target.value)} 
            className="w-full bg-gray-50 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-gray-800"
          />
        </div>
        
        <div>
          <label className="block text-sm font-bold text-gray-500 uppercase mb-2">Ingredients</label>
          <div className="space-y-2">
            {editedIngredients.map((ing, index) => (
              <div key={index} className="glass-ingredient-row">
                <input 
                  type="text"
                  value={ing.name}
                  onChange={(e) => updateIngredient(index, 'name', e.target.value)}
                  placeholder="Ingredient"
                  aria-label={`Ingredient ${index + 1}`}
                  className="min-w-0 bg-gray-50 px-2 py-2.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none text-base"
                />
                <select
                  value={ing.category}
                  aria-label={`Category for ${ing.name || `ingredient ${index + 1}`}`}
                  onChange={(e) => updateIngredient(index, 'category', e.target.value)}
                  className="w-24 sm:w-32 bg-gray-50 p-2.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                >
                  <option value="other">Other</option>
                  {DEFAULT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button 
                  onClick={() => removeIngredient(index)}
                  aria-label={`Remove ingredient ${index + 1}`}
                  className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
          <button 
            onClick={addIngredient}
            className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <Plus size={16} /> Add Ingredient
          </button>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-500 uppercase mb-1">Instructions</label>
          <textarea 
            value={editedInstructions} 
            onChange={(e) => setEditedInstructions(e.target.value)} 
            className="w-full bg-gray-50 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none h-32 resize-none text-sm" 
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button 
            onClick={() => setIsEditing(false)} 
            className="flex-1 bg-gray-100 text-gray-700 p-3 rounded-xl font-bold hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave} 
            className="flex-1 bg-indigo-600 text-white p-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
          >
            <Save size={18} /> Save Changes
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        {recipe.imageUrl && /^https:\/\//i.test(recipe.imageUrl) && (
          <img src={recipe.imageUrl} alt={recipe.name}
            className="h-20 w-20 shrink-0 rounded-xl object-cover"
            loading="lazy" referrerPolicy="no-referrer"
            onError={(event) => { event.currentTarget.hidden = true; }} />
        )}
        {recipe.sourceUrl && /^https?:\/\//i.test(recipe.sourceUrl) && (
          <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer"
            className="text-sm font-semibold text-indigo-600 underline">Original recipe</a>
        )}
        <button 
          onClick={() => setIsEditing(true)} 
          className="ml-auto flex items-center gap-1.5 text-sm font-medium text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
        >
          <Edit2 size={16} /> Edit Recipe
        </button>
      </div>

      <div className="glass-inset p-4">
         <h4 className="font-bold text-gray-500 text-xs uppercase tracking-wide mb-3">Ingredients</h4>
         <ul className="space-y-2">
           {recipe.ingredients.map((ing, i) => (
              <li key={i} className="flex items-start gap-3 text-gray-800 text-sm">
                <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-1.5 shrink-0"></div> 
                <span className="leading-snug">{ing.name}</span>
              </li>
           ))}
         </ul>
      </div>

      {recipe.instructions && (
        <div>
           <h4 className="font-bold text-gray-500 text-xs uppercase tracking-wide mb-2">Instructions</h4>
           <div className="glass-inset text-sm whitespace-pre-wrap leading-relaxed p-4">
             {recipe.instructions}
           </div>
        </div>
      )}

      <button 
        disabled={isAddingIngredients}
        onClick={async () => {
          setIsAddingIngredients(true);
          try {
            setShoppingStatus(await onAddIngredients(recipe));
          } catch {
            setShoppingStatus('Could not update the shopping list. Try again.');
          } finally {
            setIsAddingIngredients(false);
          }
        }} 
        className="glass-primary px-4 py-3"
      >
        <Plus size={20} /> {isAddingIngredients ? 'Checking shopping list…' : 'Add Ingredients to List'}
      </button>
      {shoppingStatus && <p role="status" className="text-sm">{shoppingStatus}</p>}
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [appearance, setAppearance] = useState(() => localStorage.getItem('grocery-appearance') || 'system');
  const [backgroundMotion, setBackgroundMotion] = useState(() => localStorage.getItem('grocery-background-motion') || 'on');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [isLoadingLong, setIsLoadingLong] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [homeGreeting, setHomeGreeting] = useState(getHomeGreeting);
  const [tripDay, setTripDay] = useState(() => new Date().toDateString());
  const [greetingRun, setGreetingRun] = useState(0);
  const [hasWrittenGreeting, setHasWrittenGreeting] = useState(false);
  const greetingSalutation = useRef(null);
  const greetingNames = useRef(null);
  
  // Data State
  const [items, setItems] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [mealPlan, setMealPlan] = useState([]);
  const [purchaseEvents, setPurchaseEvents] = useState([]);
  
  // UI State
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isAddRecipeOpen, setIsAddRecipeOpen] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [isSelectRecipeOpen, setIsSelectRecipeOpen] = useState(false);
  const [planningDayOffset, setPlanningDayOffset] = useState(null);
  
  // Search States
  const [recipeSearchTerm, setRecipeSearchTerm] = useState('');
  const [mealSearchTerm, setMealSearchTerm] = useState('');
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [shoppingSearchTerm, setShoppingSearchTerm] = useState('');
  const [searchTab, setSearchTab] = useState(null);
  const [recentFilter, setRecentFilter] = useState('all');
  const isMergingDuplicates = useRef(false);
  const isMigratingCategories = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => setSystemDark(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const scheduleRefresh = () => window.setTimeout(refresh, 60000 - Date.now() % 60000);
    let timer = scheduleRefresh();

    function refresh() {
      const now = new Date();
      setHomeGreeting(getHomeGreeting(now));
      setTripDay(now.toDateString());
      window.clearTimeout(timer);
      timer = scheduleRefresh();
    }

    function replayGreeting() {
      refresh();
      setHasWrittenGreeting(false);
      setGreetingRun((run) => run + 1);
    }

    const unsubscribe = onGreetingResume(document, window, replayGreeting);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || activeTab !== 'home' || hasWrittenGreeting || backgroundMotion === 'off') return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finish = () => setHasWrittenGreeting(true);
    if (backgroundMotion === 'system' && motion.matches) {
      const timer = window.setTimeout(finish, 0);
      return () => window.clearTimeout(timer);
    }
    const stop = writeGreeting([
      { text: homeGreeting, element: greetingSalutation.current },
      { text: 'Marie & Jens', element: greetingNames.current },
    ], finish);
    const handleMotion = (event) => {
      if (backgroundMotion === 'system' && event.matches) {
        stop();
        finish();
      }
    };
    motion.addEventListener('change', handleMotion);
    return () => {
      motion.removeEventListener('change', handleMotion);
      stop();
    };
  }, [activeTab, backgroundMotion, greetingRun, hasWrittenGreeting, homeGreeting, user]);

  const updateAppearance = (value) => {
    setAppearance(value);
    localStorage.setItem('grocery-appearance', value);
  };
  const isDarkMode = appearance === 'dark' || (appearance === 'system' && systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.groceryTheme = isDarkMode ? 'dark' : 'light';
    const edgeColor = getComputedStyle(root).getPropertyValue('--grocery-edge-color').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', edgeColor);
  }, [isDarkMode]);

  // Form State
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('other');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [quantityPreset, setQuantityPreset] = useState('1');
  const [customQuantityOpen, setCustomQuantityOpen] = useState(false);
  const [customQuantity, setCustomQuantity] = useState('1');
  const [customUnit, setCustomUnit] = useState('x');
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [itemSaveError, setItemSaveError] = useState(false);
  const [keepAdding, setKeepAdding] = useState(false);
  const [editingQuantity, setEditingQuantity] = useState(null);
  const [checkoffNotice, setCheckoffNotice] = useState(null);
  const [isFinishingTrip, setIsFinishingTrip] = useState(false);
  const itemNameInput = useRef(null);
  const itemSavePending = useRef(false);
  const [deleteYear, setDeleteYear] = useState(null);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [deleteItemError, setDeleteItemError] = useState('');
  
  const [newRecipeName, setNewRecipeName] = useState('');
  const [newRecipeIngredients, setNewRecipeIngredients] = useState([{ name: '', category: 'other' }]); 
  const [newRecipeInstructions, setNewRecipeInstructions] = useState('');
  const [recipeLink, setRecipeLink] = useState('');
  const [recipeImport, setRecipeImport] = useState(null);
  const [isImportingRecipe, setIsImportingRecipe] = useState(false);
  const [isSavingRecipe, setIsSavingRecipe] = useState(false);
  const [recipeFormError, setRecipeFormError] = useState('');

  // --- Auth & Data Sync ---

  useEffect(() => {
    const timer = setTimeout(() => setIsLoadingLong(true), 4000);

    const initAuth = async () => {
      try {
        if (typeof globalThis.__initial_auth_token !== 'undefined' && globalThis.__initial_auth_token) {
          await signInWithCustomToken(auth, globalThis.__initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth failed:", error);
        setAuthError(error.message);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setAuthError(null);
      }
    });
    
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    const itemsRef = collection(db, 'artifacts', appId, 'public', 'data', 'items');
    const recipesRef = collection(db, 'artifacts', appId, 'public', 'data', 'recipes');
    const mealsRef = collection(db, 'artifacts', appId, 'public', 'data', 'meals');
    const purchasesRef = collection(db, 'artifacts', appId, 'public', 'data', 'purchaseEvents');

    const unsubItems = onSnapshot(itemsRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setItems(data);
    }, (err) => console.error("Items sync error", err));

    const unsubRecipes = onSnapshot(recipesRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRecipes(data);
    }, (err) => console.error("Recipes sync error", err));

    const unsubMeals = onSnapshot(mealsRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMealPlan(data);
    }, (err) => console.error("Meals sync error", err));
    const unsubPurchases = onSnapshot(purchasesRef, (snapshot) => {
      setPurchaseEvents(snapshot.docs.map(eventDoc => ({ id: eventDoc.id, ...eventDoc.data() })));
    }, (err) => console.error('Purchase events sync error', err));

    return () => {
      unsubItems();
      unsubRecipes();
      unsubMeals();
      unsubPurchases();
    };
  }, [user]);

  useEffect(() => {
    if (!user || items.length < 2 || isMergingDuplicates.current) return;

    const duplicateGroups = findDuplicateGroups(items);
    if (duplicateGroups.length === 0) return;

    const mergeDuplicates = async () => {
      isMergingDuplicates.current = true;
      try {
        for (const group of duplicateGroups) {
          const { keeper, duplicates, data } = chooseMergedItem(group);
          const batch = writeBatch(db);
          batch.update(
            doc(db, 'artifacts', appId, 'public', 'data', 'items', keeper.id),
            data
          );
          duplicates.forEach((duplicate) => {
            batch.delete(doc(db, 'artifacts', appId, 'public', 'data', 'items', duplicate.id));
          });
          await batch.commit();
        }
      } catch (error) {
        console.error('Error merging duplicate items', error);
      } finally {
        isMergingDuplicates.current = false;
      }
    };

    mergeDuplicates();
  }, [items, user]);

  useEffect(() => {
    if (!user || isMigratingCategories.current || (items.length === 0 && recipes.length === 0)) return;
    if (findDuplicateGroups(items).length > 0) return;

    const itemUpdates = items
      .map((item) => ({ item, category: inferPreferredCategory(item.name) }))
      .filter(({ item, category }) => category !== 'other' && category !== item.category);

    const recipeUpdates = recipes.reduce((updates, recipe) => {
      let changed = false;
      const ingredients = (recipe.ingredients || []).map((ingredient) => {
        const category = inferPreferredCategory(ingredient.name);
        if (category === 'other' || category === ingredient.category) return ingredient;
        changed = true;
        return { ...ingredient, category };
      });
      if (changed) updates.push({ recipe, ingredients });
      return updates;
    }, []);

    if (itemUpdates.length === 0 && recipeUpdates.length === 0) return;

    const migrateCategories = async () => {
      isMigratingCategories.current = true;
      try {
        const batch = writeBatch(db);
        itemUpdates.forEach(({ item, category }) => {
          batch.update(
            doc(db, 'artifacts', appId, 'public', 'data', 'items', item.id),
            { category }
          );
        });
        recipeUpdates.forEach(({ recipe, ingredients }) => {
          batch.update(
            doc(db, 'artifacts', appId, 'public', 'data', 'recipes', recipe.id),
            { ingredients }
          );
        });
        await batch.commit();
      } catch (error) {
        console.error('Error migrating grocery categories', error);
      } finally {
        isMigratingCategories.current = false;
      }
    };

    migrateCategories();
  }, [items, recipes, user]);

  // --- Derived State ---
  const shoppingList = useMemo(() => items.filter(i => !i.isBought).sort((a,b) => b.createdAt?.seconds - a.createdAt?.seconds), [items]);
  const historyList = useMemo(() => items.filter(i => i.isBought).sort((a,b) => b.boughtAt?.seconds - a.boughtAt?.seconds), [items]);
  const tripItems = historyList.filter(item => isOpenTripItem(item, tripDay));
  const undoableTripItem = tripItems.find(item => item.purchaseEventId === checkoffNotice?.item?.purchaseEventId);
  
  // Filtered lists
  const filteredShoppingList = useMemo(() => {
    if (!shoppingSearchTerm) return shoppingList;
    return shoppingList.filter(item => item.name.toLowerCase().includes(shoppingSearchTerm.toLowerCase()));
  }, [shoppingList, shoppingSearchTerm]);

  const filteredHistory = useMemo(() => {
    return historyList.filter(item => {
      if (!item.name.toLowerCase().includes(historySearchTerm.toLowerCase())) return false;
      if (recentFilter === 'all') return true;
      const bought = item.boughtAt?.seconds ? item.boughtAt.seconds * 1000 : 0;
      return bought && Date.now() - bought <= (recentFilter === 'week' ? 7 : 31) * 86400000;
    });
  }, [historyList, historySearchTerm, recentFilter]);

  const filteredRecipes = useMemo(() => {
    if (!recipeSearchTerm) return recipes;
    return recipes.filter(r => r.name.toLowerCase().includes(recipeSearchTerm.toLowerCase()));
  }, [recipes, recipeSearchTerm]);

  const selectedItem = useMemo(() => items.find(item => item.id === selectedItemId) || null, [items, selectedItemId]);

  const recentItemSuggestions = useMemo(
    () => {
      if (selectedItem) return [];
      const query = normalizeItemName(newItemName);
      return findItemSuggestions(historyList, newItemName).filter(item => {
        const candidate = normalizeItemName(item.name);
        return candidate.includes(query) || query.includes(candidate) || itemSimilarity(item.name, newItemName) >= 0.78;
      });
    },
    [historyList, newItemName, selectedItem]
  );

  const semanticItemMatch = useMemo(
    () => selectedItem || findSemanticMatch(items, newItemName),
    [items, newItemName, selectedItem]
  );

  const autoRecentMatch = useMemo(() => {
    if (recentItemSuggestions.length !== 1 || normalizeItemName(newItemName).length < 3) return null;
    return itemSimilarity(recentItemSuggestions[0].name, newItemName) >= 0.78 ? recentItemSuggestions[0] : null;
  }, [recentItemSuggestions, newItemName]);
  const effectiveItemMatch = semanticItemMatch || autoRecentMatch;
  const hasItemName = Boolean(newItemName.trim());
  const hasItemMatch = Boolean(effectiveItemMatch || recentItemSuggestions.length);
  const analyticsEvents = useMemo(() => purchaseEvents.length ? purchaseEvents : historyList.map(item => ({
    id: `legacy-${item.id}`,
    checkedAt: item.boughtAt,
    itemName: item.name,
    category: item.category,
  })), [purchaseEvents, historyList]);
  const shoppingAnalytics = useMemo(() => buildShoppingAnalytics(analyticsEvents), [analyticsEvents]);
  const homeInsight = useMemo(() => getDailyShoppingInsight(shoppingAnalytics), [shoppingAnalytics]);

  const topRecipes = useMemo(() => {
    const counts = {};
    mealPlan.forEach(meal => {
      if (meal.recipeId) {
        counts[meal.recipeId] = (counts[meal.recipeId] || 0) + 1;
      }
    });

    return Object.entries(counts)
      .map(([id, count]) => {
        const recipe = recipes.find(r => r.id === id);
        return recipe ? { ...recipe, count } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }, [mealPlan, recipes]);

  const topItems = useMemo(() => {
    return items
      .filter(i => i.buyCount > 0)
      .sort((a, b) => b.buyCount - a.buyCount)
      .slice(0, 5);
  }, [items]);

  const allCategories = useMemo(() => {
    return DEFAULT_CATEGORIES;
  }, []);

  // --- Actions ---

  const addItem = async (name, category = 'other', quantity = { value: 1, unit: 'x' }, { item, keepSeparate = false } = {}) => {
    if (!name.trim() || !user) return false;
    const requested = typeof quantity === 'number'
      ? { value: Math.max(1, quantity), unit: 'x' }
      : { value: Math.max(0.01, Number(quantity.value) || 1), unit: quantity.unit || 'x' };
    try {
      const existingItem = keepSeparate ? null : item || findSemanticMatch(items, name);
      if (existingItem) {
        const existingRef = doc(db, 'artifacts', appId, 'public', 'data', 'items', existingItem.id);
        await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(existingRef);
          if (!snapshot.exists()) throw new Error('Matched item is no longer available');
          const current = snapshot.data();
          const combine = !current.isBought && (current.quantityUnit || 'x') === requested.unit;
          const value = requested.value + (combine
            ? Math.max(0.01, current.quantityValue || current.quantity || 1)
            : 0);
          transaction.update(existingRef, {
            quantity: requested.unit === 'x' ? value : 1,
            quantityValue: value,
            quantityUnit: requested.unit,
            ...(current.isBought ? {
              isBought: false,
              boughtAt: null,
              purchaseEventId: null,
              inCurrentTrip: false,
              category: current.category || category,
            } : {}),
          });
        });
        return true;
      }

      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'items'), {
        name: name.trim(),
        category,
        isBought: false,
        createdAt: serverTimestamp(),
        buyCount: 0,
        quantity: requested.unit === 'x' ? requested.value : 1,
        quantityValue: requested.value,
        quantityUnit: requested.unit,
        ...(keepSeparate ? { keepSeparate: true } : {}),
      });
      return true;
    } catch (e) {
      console.error("Error adding item", e);
      return false;
    }
  };

  const itemCategoryExamples = useMemo(() => [
    ...items,
    ...recipes.flatMap((recipe) => recipe.ingredients || []),
  ], [items, recipes]);

  const handleNewItemNameChange = (value) => {
    setNewItemName(value);
    setSelectedItemId(null);
    setItemSaveError(false);
    if (value.trim()) {
      setNewItemCategory(inferItemCategory(itemCategoryExamples, value));
    }
  };

  const resetItemForm = () => {
    setItemSaveError(false);
    setNewItemName('');
    setNewItemCategory('other');
    setSelectedItemId(null);
    setQuantityPreset('1');
    setCustomQuantityOpen(false);
    setCustomQuantity('1');
    setCustomUnit('x');
  };

  const closeAddItemModal = () => {
    setIsAddItemOpen(false);
    setKeepAdding(false);
    setEditingQuantity(null);
    resetItemForm();
  };

  const openQuantityEditor = (item) => {
    resetItemForm();
    setEditingQuantity(item);
    setCustomQuantityOpen(true);
    setCustomQuantity(String(item.quantityValue || item.quantity || 1));
    setCustomUnit(item.quantityUnit || 'x');
    setIsAddItemOpen(true);
  };

  const openAddItemModal = (item = null) => {
    setItemSaveError(false);
    setSelectedItemId(item?.id || null);
    setNewItemName(item?.name || '');
    setNewItemCategory(item?.category || 'other');
    setQuantityPreset('1');
    setCustomQuantityOpen(false);
    setCustomQuantity('1');
    setCustomUnit('x');
    setIsAddItemOpen(true);
  };

  const currentQuantity = () => {
    if (customQuantityOpen) return { value: customQuantity, unit: customUnit };
    return { '1': { value: 1, unit: 'x' }, '500 g': { value: 500, unit: 'g' }, '1 kg': { value: 1, unit: 'kg' }, '1 L': { value: 1, unit: 'L' } }[quantityPreset];
  };

  const submitItem = async ({ item, quantity = currentQuantity(), keepSeparate = false } = {}) => {
    const name = item?.name || newItemName;
    if (!name.trim() || itemSavePending.current) return;

    itemSavePending.current = true;
    setIsSavingItem(true);
    setItemSaveError(false);
    const category = item ? item.category || 'other' : newItemCategory;
    const saved = await addItem(name, category, quantity, { item, keepSeparate });
    itemSavePending.current = false;
    setIsSavingItem(false);
    if (!saved) {
      setItemSaveError(true);
      return;
    }
    if (keepAdding) {
      resetItemForm();
      requestAnimationFrame(() => itemNameInput.current?.focus());
      return;
    }
    closeAddItemModal();
  };

  const saveQuantity = async () => {
    if (itemSavePending.current) return;
    const { value, unit } = currentQuantity();
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0.01) {
      setItemSaveError(true);
      return;
    }
    itemSavePending.current = true;
    setIsSavingItem(true);
    setItemSaveError(false);
    try {
      const itemRef = doc(db, 'artifacts', appId, 'public', 'data', 'items', editingQuantity.id);
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(itemRef);
        if (!snapshot.exists() || snapshot.data().isBought) throw new Error('Item is no longer on the list');
        transaction.update(itemRef, {
          quantity: unit === 'x' ? amount : 1,
          quantityValue: amount,
          quantityUnit: unit,
        });
      });
      closeAddItemModal();
    } catch {
      setItemSaveError(true);
    } finally {
      itemSavePending.current = false;
      setIsSavingItem(false);
    }
  };

  const checkOffItem = async (item) => {
    if (!user) return;
    const itemRef = doc(db, 'artifacts', appId, 'public', 'data', 'items', item.id);
    const eventRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'purchaseEvents'));
    try {
      const checked = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(itemRef);
        if (!snapshot.exists() || snapshot.data().isBought) return false;
        const current = snapshot.data();
        const count = Math.max(1, current.quantity || 1);
        transaction.update(itemRef, {
          isBought: true,
          boughtAt: serverTimestamp(),
          buyCount: (current.buyCount || 0) + count,
          purchaseEventId: eventRef.id,
          inCurrentTrip: true,
        });
        transaction.set(eventRef, {
          sourceItemId: item.id,
          itemName: current.name,
          category: current.category || 'other',
          quantityValue: current.quantityValue || current.quantity || 1,
          quantityUnit: current.quantityUnit || 'x',
          checkedAt: serverTimestamp(),
        });
        return true;
      });
      if (checked) setCheckoffNotice({ item: { ...item, purchaseEventId: eventRef.id }, message: `Checked off ${item.name}.` });
    } catch {
      setCheckoffNotice({ message: `Couldn’t check off ${item.name}. Try again.` });
    }
  };

  const undoCheckoff = async (item) => {
    const itemRef = doc(db, 'artifacts', appId, 'public', 'data', 'items', item.id);
    const eventRef = doc(db, 'artifacts', appId, 'public', 'data', 'purchaseEvents', item.purchaseEventId);
    try {
      const restored = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(itemRef);
        const current = snapshot.data();
        if (!isOpenTripItem(current, new Date().toDateString()) || current.purchaseEventId !== eventRef.id) return false;
        transaction.update(itemRef, {
          isBought: false,
          boughtAt: null,
          purchaseEventId: null,
          inCurrentTrip: false,
          buyCount: Math.max(0, (current.buyCount || 0) - Math.max(1, current.quantity || 1)),
        });
        transaction.delete(eventRef);
        return true;
      });
      setCheckoffNotice({ message: restored ? `${item.name} is back on the list.` : `${item.name} has already changed on the shared list.` });
    } catch {
      setCheckoffNotice({ item, message: `Couldn’t undo ${item.name}. Try again.` });
    }
  };

  const finishTrip = async () => {
    setIsFinishingTrip(true);
    try {
      await runTransaction(db, async transaction => {
        const snapshots = await Promise.all(tripItems.map(item =>
          transaction.get(doc(db, 'artifacts', appId, 'public', 'data', 'items', item.id))
        ));
        snapshots.forEach((snapshot, index) => {
          const current = snapshot.data();
          if (current?.isBought && current.purchaseEventId === tripItems[index].purchaseEventId) {
            transaction.update(snapshot.ref, { inCurrentTrip: false });
          }
        });
      });
      setCheckoffNotice({ message: 'Shopping trip finished.' });
    } catch {
      setCheckoffNotice({ message: 'Couldn’t finish the trip. Try again.' });
    } finally {
      setIsFinishingTrip(false);
    }
  };

  const requestItemDeletion = (item) => {
    setDeleteItemError('');
    setItemToDelete(item);
  };

  const deleteItem = async () => {
    if (!user || !itemToDelete || isDeletingItem) return;
    setIsDeletingItem(true);
    setDeleteItemError('');
    try {
      const itemRef = doc(db, 'artifacts', appId, 'public', 'data', 'items', itemToDelete.id);
      const deleted = await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(itemRef);
        if (!snapshot.exists()) return true;
        if (Boolean(snapshot.data().isBought) !== Boolean(itemToDelete.isBought)) return false;
        transaction.delete(itemRef);
        return true;
      });
      if (deleted) setItemToDelete(null);
      else setDeleteItemError('This item has moved on the shared list. Close this message and check the item again.');
    } catch (error) {
      console.error('Error deleting item', error);
      setDeleteItemError('Could not delete the item. Try again.');
    } finally {
      setIsDeletingItem(false);
    }
  };

  const availableYears = useMemo(() => {
    const years = new Set([new Date().getFullYear()]);
    purchaseEvents.forEach(event => { if (eventYear(event)) years.add(eventYear(event)); });
    historyList.forEach(item => { if (eventYear(item)) years.add(eventYear(item)); });
    return [...years].sort((left, right) => right - left);
  }, [purchaseEvents, historyList]);

  const deleteYearData = async () => {
    if (!user || !deleteYear) return;
    try {
      const targets = [
        ...purchaseEvents.filter(event => eventYear(event) === deleteYear).map(event => ({ collectionName: 'purchaseEvents', id: event.id })),
        ...historyList.filter(item => eventYear(item) === deleteYear).map(item => ({ collectionName: 'items', id: item.id })),
      ];
      for (let index = 0; index < targets.length; index += 450) {
        const batch = writeBatch(db);
        targets.slice(index, index + 450).forEach(target => batch.delete(doc(db, 'artifacts', appId, 'public', 'data', target.collectionName, target.id)));
        await batch.commit();
      }
      setDeleteYear(null);
    } catch (error) {
      console.error('Error deleting yearly shopping data', error);
    }
  };

  const deleteRecipe = async (id) => {
    if (!user) return;
    if (!window.confirm("Are you sure you want to delete this recipe?")) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'recipes', id));
      if (selectedRecipe && selectedRecipe.id === id) setSelectedRecipe(null);
    } catch (e) {
      console.error("Error deleting recipe", e);
    }
  };

  const updateRecipe = async (id, updatedData) => {
    if (!user) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'recipes', id);
      await updateDoc(docRef, updatedData);
      if (selectedRecipe && selectedRecipe.id === id) {
        setSelectedRecipe({ ...selectedRecipe, ...updatedData });
      }
    } catch (e) {
      console.error("Error updating recipe", e);
    }
  };

  const deleteMeal = async (mealId) => {
    if (!user) return;
    if (!window.confirm("Remove this meal from the plan?")) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'meals', mealId));
    } catch (e) {
      console.error("Error deleting meal", e);
    }
  };

  const updateNewRecipeIngredient = (index, field, value) => {
    const updated = [...newRecipeIngredients];
    updated[index] = { ...updated[index], [field]: value };
    setNewRecipeIngredients(updated);
  };

  const addNewRecipeIngredientRow = () => {
    setNewRecipeIngredients([...newRecipeIngredients, { name: '', category: 'other' }]);
  };

  const removeNewRecipeIngredientRow = (index) => {
    setNewRecipeIngredients(newRecipeIngredients.filter((_, i) => i !== index));
  };

  const importRecipe = async () => {
    if (!recipeLink.trim() || isImportingRecipe || isSavingRecipe) return;
    if ((newRecipeName.trim() || newRecipeInstructions.trim() || newRecipeIngredients.some((ingredient) => ingredient.name.trim()))
        && !window.confirm('Replace the current recipe draft with this import?')) return;
    setIsImportingRecipe(true);
    setRecipeFormError('');
    try {
      const response = await fetch('/api/import-recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: recipeLink.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setRecipeImport({ sourceUrl: result.sourceUrl, imageUrl: result.imageUrl });
      setNewRecipeName(result.name);
      setNewRecipeInstructions(result.instructions);
      setNewRecipeIngredients(result.ingredients.map((name) => ({
        name,
        category: recipeIngredientCategory(name, itemCategoryExamples),
      })));
    } catch (error) {
      setRecipeFormError(error instanceof SyntaxError
        ? 'Recipe import is unavailable. You can enter the recipe manually.'
        : error.message || 'Could not import this recipe.');
    } finally {
      setIsImportingRecipe(false);
    }
  };

  const addRecipe = async () => {
    if (!newRecipeName.trim() || !user || isSavingRecipe || isImportingRecipe) return;
    setIsSavingRecipe(true);
    setRecipeFormError('');
    
    const ingredientsList = newRecipeIngredients
      .filter(ing => ing.name.trim().length > 0)
      .map(ing => ({
        name: ing.name.trim(),
        category: ing.category || 'other',
        isDone: false 
      }));

    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'recipes'), {
        name: newRecipeName.trim(),
        ingredients: ingredientsList,
        instructions: newRecipeInstructions,
        ...recipeImport,
        createdAt: serverTimestamp()
      });
      setIsAddRecipeOpen(false);
      setNewRecipeName('');
      setNewRecipeIngredients([{ name: '', category: 'other' }]);
      setNewRecipeInstructions('');
      setRecipeLink('');
      setRecipeImport(null);
    } catch (e) {
      console.error("Error adding recipe", e);
      setRecipeFormError('Could not save this recipe. Try again.');
    } finally {
      setIsSavingRecipe(false);
    }
  };

  const addRecipeToShoppingList = async (recipe) => {
    if (!user) throw new Error('Shopping list is unavailable');
    const itemsRef = collection(db, 'artifacts', appId, 'public', 'data', 'items');
    const latest = await getDocsFromServer(itemsRef);
    const currentItems = latest.docs.map((snapshot) => ({ ...snapshot.data(), id: snapshot.id }));
    const { added, skipped } = await addShoppingIngredients({
      ingredients: recipe.ingredients,
      currentItems,
      itemRef: (id) => doc(itemsRef, id),
      transact: (operation) => runTransaction(db, operation),
      timestamp: serverTimestamp,
    });
    if (!added && !skipped) return 'This recipe has no ingredients to add.';
    return skipped ? `Added ${added}. Already on the list: ${skipped}.` : `Added ${added} to the shopping list.`;
  };

  const addHistoryItemBack = (item) => openAddItemModal(item);

  const planMeal = async (recipe, dayOffset) => {
    if (!user) return;
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);

    const existingMeal = mealPlan.find(m => new Date(m.date).toDateString() === date.toDateString());
    
    try {
      if (existingMeal) {
         await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'meals', existingMeal.id));
      }

      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'meals'), {
        recipeId: recipe.id,
        date: date.toISOString(),
      });
      
      let ingredientStatus = '';
      if (window.confirm(`Do you want to add the ingredients for ${recipe.name} to your shopping list?`)) {
        try {
          ingredientStatus = ' ' + await addRecipeToShoppingList(recipe);
        } catch {
          ingredientStatus = ' Could not add ingredients. Try again from the recipe.';
        }
      }
      
      alert(`Planned ${recipe.name} for ${date.toLocaleDateString('en-US', {weekday: 'long'})}!${ingredientStatus}`);
    } catch(e) { console.error(e) }
  };

  // --- Render Header Logic ---
  const renderHeader = () => {
    const header = {
      shopping: {
        title: 'Shopping List',
        detail: `${shoppingList.length} ${shoppingList.length === 1 ? 'item' : 'items'} left`,
        search: { label: 'Search items', buttonLabel: 'Search shopping list', value: shoppingSearchTerm, update: setShoppingSearchTerm },
      },
      recipes: {
        title: 'Our Recipes',
        detail: `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} saved${usesPreviewData ? ' · Preview data' : ''}`,
        search: { label: 'Search recipes', value: recipeSearchTerm, update: setRecipeSearchTerm },
      },
      history: {
        title: 'Recently Bought',
        detail: `${historyList.length} ${historyList.length === 1 ? 'item' : 'items'} bought`,
        search: { label: 'Search history', value: historySearchTerm, update: setHistorySearchTerm },
      },
      analytics: { title: 'Plan' },
    }[activeTab];
    if (!header) return null;
    const searchOpen = Boolean(header.search && (searchTab === activeTab || header.search.value));

    return (
      <header className="glass-tab-header">
        <div className="glass-tab-tools">
          <button type="button" className="glass-circle glass-surface" aria-label="Back to Home" onClick={() => setActiveTab('home')}>
            <ChevronRight className="rotate-180" size={22} aria-hidden="true" />
          </button>
          {header.search && (
            <div className="glass-tab-search" data-open={searchOpen}>
              <button
                type="button"
                className="glass-circle glass-surface"
                aria-expanded={searchOpen}
                aria-label={searchOpen ? 'Close search' : header.search.buttonLabel || header.search.label}
                onClick={() => {
                  setSearchTab(searchOpen ? null : activeTab);
                  if (searchOpen) header.search.update('');
                }}
              >
                {searchOpen ? <X size={19} aria-hidden="true" /> : <Search size={19} aria-hidden="true" />}
              </button>
              {searchOpen && (
                <input key={activeTab} autoFocus type="search" className="glass-inset" aria-label={header.search.label} placeholder={`${header.search.label}…`} value={header.search.value} onChange={event => header.search.update(event.target.value)} />
              )}
            </div>
          )}
          {activeTab === 'recipes' && (
            <button type="button" className="glass-circle glass-surface glass-accent" aria-label="Add recipe" onClick={() => setIsAddRecipeOpen(true)}>
              <Plus size={22} aria-hidden="true" />
            </button>
          )}
        </div>
        <h1>{header.title}</h1>
        {header.detail && <p>{header.detail}</p>}
      </header>
    );
  };

  // --- Render Content Views ---

  const renderHomeView = () => (
    <div className="glass-home">
      <SilkWaves preference={backgroundMotion} />
      <div className="glass-home-content">
        <div className="glass-home-heading">
          <button type="button" aria-label="Settings" onClick={() => setActiveTab('settings')} className="glass-circle glass-surface">
            <Settings size={20} aria-hidden="true" />
          </button>
          <h1 key={greetingRun} className="glass-greeting" aria-label={`${homeGreeting}, Marie & Jens`} data-writing={hasWrittenGreeting || backgroundMotion === 'off' ? undefined : ''} data-greeting-motion={backgroundMotion}>
            <span className="glass-greeting-line glass-greeting-salutation" aria-hidden="true">
              <span className="glass-greeting-text">{homeGreeting}</span>
              <span className="glass-greeting-reveal" ref={greetingSalutation} />
            </span>
            <span className="glass-greeting-line glass-greeting-names" aria-hidden="true">
              <span className="glass-greeting-text">Marie &amp; Jens</span>
              <span className="glass-greeting-reveal" ref={greetingNames} />
            </span>
          </h1>
        </div>
        <section className="glass-surface glass-shopping-card" aria-label="Shopping">
          <button type="button" className="glass-shopping-link" onClick={() => setActiveTab('shopping')}>
            <span className="glass-cart-icon"><ShoppingCart size={27} aria-hidden="true" /></span>
            <span><strong>Shopping List</strong><small>{shoppingList.length} {shoppingList.length === 1 ? 'item' : 'items'} left</small></span>
            <ChevronRight size={19} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => openAddItemModal()} className="glass-primary">
            <Plus size={22} aria-hidden="true" /> Add item
          </button>
        </section>
        <div className="glass-shortcuts">
          {[
            ['recipes', ChefHat, 'Recipes'],
            ['history', Clock3, 'Recent'],
            ['analytics', Calendar, 'Plan'],
          ].map(([tab, Icon, label]) => (
            <button key={tab} type="button" className="glass-surface" onClick={() => setActiveTab(tab)}>
              {React.createElement(Icon, { size: 25, strokeWidth: 1.65, "aria-hidden": true })}
              <span>{label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="glass-surface glass-insight" onClick={() => setActiveTab('analytics')}>
          <span>{homeInsight.value}</span>
          <span><strong>{homeInsight.title}</strong><small>{homeInsight.detail}</small></span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const renderSettingsView = () => (
    <div className="glass-settings space-y-4">
      <button onClick={() => setActiveTab('home')} className="text-sm font-bold text-[#7548D8]">← Home</button>
      <div><p className="text-xs font-bold uppercase tracking-widest text-[#7548D8]">Marie &amp; Jens</p><h1 className="text-3xl font-bold mt-1">Settings</h1></div>
      <section><p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">General</p><div className="glass-surface glass-card overflow-hidden"><div className="p-4 border-b border-purple-50"><div className="flex gap-3 items-center mb-3"><span className="p-2 rounded-xl bg-purple-50 text-[#7548D8]"><Settings size={18} /></span><span><strong className="block">Appearance</strong><small className="text-gray-500">System follows your iPhone schedule</small></span></div><div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-purple-50">{['system','light','dark'].map(mode => <button key={mode} onClick={() => updateAppearance(mode)} className={`py-2 rounded-lg text-xs font-bold capitalize ${appearance === mode ? 'bg-white text-[#7548D8] shadow-sm' : 'text-gray-500'}`}>{mode}</button>)}</div></div><div className="flex gap-3 items-center p-4"><span className="p-2 rounded-xl bg-purple-50 text-[#7548D8]"><Package size={18} /></span><span><strong className="block">Categories</strong><small className="text-gray-500">{DEFAULT_CATEGORIES.length} categories · English primary</small></span></div></div></section>
      <section className="glass-surface glass-card p-4">
        <fieldset>
          <legend className="font-bold">Home motion</legend>
          <p className="text-sm text-gray-500 mb-3">Animate the greeting and waves. System follows Reduce Motion.</p>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-purple-50">
            {['on', 'system', 'off'].map(mode => (
              <button
                key={mode}
                type="button"
                aria-pressed={backgroundMotion === mode}
                onClick={() => {
                  setBackgroundMotion(mode);
                  localStorage.setItem('grocery-background-motion', mode);
                }}
                className={`min-h-11 rounded-lg text-xs font-bold capitalize ${backgroundMotion === mode ? 'bg-white text-[#7548D8] shadow-sm [.theme-dark_&]:text-purple-300' : 'text-gray-500'}`}
              >
                {mode}
              </button>
            ))}
          </div>
        </fieldset>
      </section>
      <section><p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Data</p><div className="glass-surface glass-card overflow-hidden"><div className="flex gap-3 items-center p-4 border-b border-purple-50"><span className="p-2 rounded-xl bg-purple-50 text-[#7548D8]"><Database size={18} /></span><span><strong className="block">Firebase sync</strong><small className="text-gray-500">Connected · {purchaseEvents.length} recorded check-offs</small></span></div><div className="flex gap-3 items-center p-4"><span className="p-2 rounded-xl bg-purple-50 text-[#7548D8]"><ShoppingBag size={18} /></span><span><strong className="block">Library</strong><small className="text-gray-500">{items.length} items · {recipes.length} recipes</small></span></div></div></section>
      <section><p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Danger Zone</p><div className="glass-surface glass-card overflow-hidden">{availableYears.map(year => <button key={year} onClick={() => setDeleteYear(year)} className="w-full flex gap-3 items-center p-4 text-left border-b last:border-0 border-red-50"><span className="p-2 rounded-xl bg-red-50 text-red-600"><Trash2 size={18} /></span><span className="flex-1"><strong className="block text-red-700">Delete {year} shopping data</strong><small className="text-gray-500">Removes checked-off items and analytics for this year</small></span><ChevronRight size={18} className="text-red-300" /></button>)}</div></section>
    </div>
  );

  const renderShoppingListView = () => (
    <div className="glass-list">
      {filteredShoppingList.length === 0 ? (
        <div className="glass-card glass-surface glass-empty">
          {shoppingList.length === 0 ? (
            <>
              <ShoppingCart size={48} className="mx-auto mb-2 opacity-50" />
              <p>Your list is empty.</p>
              <p className="text-sm">Add items or check your recipes!</p>
            </>
          ) : (
            <p>No items found.</p>
          )}
        </div>
      ) : (
        <div className="glass-list-groups">
          {DEFAULT_CATEGORIES.map(category => {
            const categoryItems = filteredShoppingList.filter(item => (item.category || 'other') === category.id);
            if (!categoryItems.length) return null;
            const CategoryIcon = category.icon;
            return (
              <section key={category.id} className="glass-list-card glass-card glass-surface">
                <h2><CategoryIcon size={18} aria-hidden="true" /> {category.name}</h2>
                {categoryItems.map(item => (
                  <div key={item.id} className="glass-list-row glass-inset">
                    <button type="button" aria-label={`Check off ${item.name}`} onClick={() => checkOffItem(item)} className="glass-check">
                      <span aria-hidden="true" />
                      <span>{item.name}</span>
                    </button>
                    <button type="button" aria-label={`Edit quantity for ${item.name}, currently ${formatQuantity(item)}`} onClick={() => openQuantityEditor(item)} className="glass-quantity">
                      <span>{formatQuantity(item)}</span>
                    </button>
                    <button type="button" aria-label={`Delete ${item.name} from shopping list`}
                      onClick={() => requestItemDeletion(item)}
                      className="glass-circle glass-delete min-h-11 min-w-11 shrink-0">
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
      {tripItems.length > 0 && (
        <details className="glass-trip glass-card glass-surface">
          <summary><ChevronRight size={19} aria-hidden="true" /> Checked this trip ({tripItems.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {tripItems.map(item => (
              <li key={item.id} className="glass-inset flex min-h-11 items-center gap-3 px-2">
                <Check size={18} aria-hidden="true" />
                <span className="flex-1">{item.name} · {formatQuantity(item)}</span>
                {item.purchaseEventId && <button type="button" aria-label={`Undo check-off for ${item.name}`} onClick={() => undoCheckoff(item)} className="min-h-11 px-2 font-bold text-[#7548D8] [.theme-dark_&]:text-purple-300">Undo</button>}
              </li>
            ))}
          </ul>
          <button type="button" onClick={finishTrip} disabled={isFinishingTrip} className="mt-2 min-h-11 rounded-xl border border-purple-200 px-3 font-bold text-[#7548D8] disabled:opacity-60 [.theme-dark_&]:text-purple-300">Finish trip</button>
        </details>
      )}
    </div>
  );

  const renderHistoryView = () => (
    <div className="glass-tab-content">
      <div className="glass-surface glass-segment" aria-label="Purchase period" role="group">
        {[['all', 'All'], ['week', 'This Week'], ['month', 'This Month']].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={recentFilter === id} onClick={() => setRecentFilter(id)}>{label}</button>
        ))}
      </div>
      {filteredHistory.length === 0 ? (
        <div className="glass-card glass-surface glass-empty">
          {historyList.length === 0 && <History size={30} className="mx-auto mb-2" aria-hidden="true" />}
          <p>{historyList.length === 0 ? 'No history yet.' : 'No items found.'}</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredHistory.map(item => (
            <li key={item.id} className="glass-surface glass-row">
              <span className="glass-row-icon"><History size={19} aria-hidden="true" /></span>
              <div className="glass-row-main">
                <strong>{item.name}</strong>
                <span className="glass-row-meta">{formatQuantity(item)} <CategoryBadge categoryId={item.category} /></span>
              </div>
              <button type="button" aria-label={`Add ${item.name} back`} onClick={() => addHistoryItemBack(item)} className="glass-circle glass-inset glass-accent">
                <Plus size={19} aria-hidden="true" />
              </button>
              <button type="button" aria-label={`Delete ${item.name} from recents`}
                onClick={() => requestItemDeletion(item)} className="glass-circle glass-inset glass-delete min-h-11 min-w-11 shrink-0">
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderRecipesView = () => (
    <div className="glass-tab-content">
      {filteredRecipes.length > 0 ? (
        <ul className="space-y-2.5">
          {filteredRecipes.map(recipe => (
            <li key={recipe.id} className="glass-surface glass-row">
              <button type="button" className="glass-row-link" onClick={() => setSelectedRecipe(recipe)}>
                <span className="glass-row-icon relative overflow-hidden">
                  <ChefHat size={20} aria-hidden="true" />
                  {recipe.imageUrl && /^https:\/\//i.test(recipe.imageUrl) && (
                    <img key={recipe.imageUrl} src={recipe.imageUrl} alt="" loading="lazy"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover"
                      onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                  )}
                </span>
                <span className="glass-row-main">
                  <strong>{recipe.name}</strong>
                  <small>{recipe.ingredients.length} {recipe.ingredients.length === 1 ? 'ingredient' : 'ingredients'}</small>
                </span>
                <ChevronRight size={16} className="shrink-0" aria-hidden="true" />
              </button>
              <button type="button" aria-label={`Delete recipe ${recipe.name}`} onClick={() => deleteRecipe(recipe.id)} className="glass-circle glass-inset glass-delete">
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="glass-card glass-surface glass-empty">
          <Utensils size={30} className="mx-auto mb-2" aria-hidden="true" />
          <p>{recipes.length === 0 ? 'No recipes yet.' : 'No recipes found.'}</p>
        </div>
      )}
    </div>
  );

  const renderAnalyticsView = () => {
    const categoryCounts = historyList.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {});

    return (
      <div className="glass-tab-content">
        <section className="glass-card glass-surface p-4">
          <h2 className="glass-section-title mb-3">
            <Calendar size={18} /> Next Meals
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {[0, 1, 2, 3].map(offset => {
               const date = new Date();
               date.setDate(date.getDate() + offset);
               const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
               const plannedMeal = mealPlan.find(m => new Date(m.date).toDateString() === date.toDateString());
               const recipeName = plannedMeal ? recipes.find(r => r.id === plannedMeal.recipeId)?.name : null;

               return (
                 <div key={offset} className="glass-inset min-w-[140px] p-3 flex flex-col justify-between min-h-28">
                   <div className="flex justify-between items-start">
                     <span className="text-xs font-bold glass-accent uppercase">{dayName}</span>
                     {plannedMeal ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMeal(plannedMeal.id);
                          }}
                          type="button" aria-label={`Remove meal for ${dayName}`} className="glass-circle glass-inset glass-delete"
                        >
                          <X size={14} />
                        </button>
                     ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlanningDayOffset(offset);
                            setMealSearchTerm(''); 
                            setIsSelectRecipeOpen(true);
                          }}
                          type="button" aria-label={`Add meal for ${dayName}`} className="glass-circle glass-inset glass-accent"
                        >
                         <Plus size={14} />
                        </button>
                     )}
                   </div>
                   {recipeName ? (
                     <div className="mt-2">
                        <span className="text-sm font-semibold line-clamp-2 leading-tight">{recipeName}</span>
                        <div className="mt-1 flex items-center gap-1 text-xs glass-muted">
                          <Check size={10} /> List added
                        </div>
                     </div>
                   ) : (
                     <span className="text-xs glass-muted mt-2">Nothing planned</span>
                   )}
                 </div>
               );
            })}
          </div>
        </section>

        <section className="glass-card glass-surface p-4">
          <div className="flex items-center justify-between mb-4"><div><h2 className="glass-section-title">Shopping rhythm</h2><p className="text-sm text-gray-500">Calculated from item check-offs grouped into store trips</p></div><Clock3 size={20} className="text-[#7548D8]" /></div>
          {shoppingAnalytics.trips.length < 2 ? <div className="glass-inset p-3 text-sm glass-muted">Check off items after at least two shopping trips to calculate your rhythm.</div> : <div className="grid grid-cols-2 gap-3">
            <div className="glass-inset p-3"><strong className="text-xl glass-accent">{shoppingAnalytics.averageDaysBetweenTrips.toFixed(1)} days</strong><small className="block text-gray-500">Between shopping trips</small></div>
            <div className="glass-inset p-3"><strong className="text-xl glass-accent">{shoppingAnalytics.tripsThisMonth}</strong><small className="block text-gray-500">Trips this month</small></div>
            <div className="glass-inset p-3"><strong className="text-xl glass-accent">{shoppingAnalytics.averageItemsPerTrip.toFixed(1)}</strong><small className="block text-gray-500">Items per trip</small></div>
            <div className="glass-inset p-3"><strong className="text-xl glass-accent">{shoppingAnalytics.commonShoppingDay}</strong><small className="block text-gray-500">Most common day</small></div>
          </div>}
        </section>

        <section className="glass-surface glass-card glass-year p-5 relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-10 transform translate-x-4 -translate-y-4">
             <Award size={100} />
           </div>
           <h2 className="text-2xl font-bold mb-1">My Year in Groceries</h2>
           <p className="text-white/[.85] text-sm mb-4">Your culinary journey highlights</p>
           
           <div className="glass-inset p-4 mb-4">
              <p className="text-xs text-white/[.85] uppercase font-bold mb-2">My Top Items</p>
              <ul className="space-y-2">
                {topItems.map((item, idx) => (
                  <li key={item.id} className="flex justify-between items-center text-sm border-b border-white/10 pb-1 last:border-0 last:pb-0">
                    <span className="text-white/90 font-medium">{idx + 1}. {item.name}</span>
                    <span className="text-white/[.85] bg-white/10 px-2 py-0.5 rounded-full text-xs">{item.buyCount}x</span>
                  </li>
                ))}
                {topItems.length === 0 && <li className="text-white/80 text-xs">No items bought yet.</li>}
              </ul>
           </div>

           <div className="glass-inset p-4">
              <div className="flex items-center gap-2 mb-4 text-white/[.85] text-xs font-semibold uppercase tracking-wider">
                  <Trophy size={14} className="text-yellow-400" /> Favorite Recipes
              </div>
              <div className="flex justify-center items-end gap-2 px-2 h-32">
                  <PodiumStep rank={2} recipe={topRecipes[1]} height="h-16" color="bg-purple-300/30" textColor="text-purple-100" />
                  <PodiumStep rank={1} recipe={topRecipes[0]} height="h-24" color="bg-yellow-400/40" textColor="text-yellow-100" />
                  <PodiumStep rank={3} recipe={topRecipes[2]} height="h-10" color="bg-indigo-300/30" textColor="text-indigo-100" />
              </div>
           </div>
        </section>

        <section className="glass-card glass-surface p-4">
          <h2 className="glass-section-title mb-4">
            <PieChart size={18} /> Category Breakdown
          </h2>
          <div className="space-y-3">
             {Object.entries(categoryCounts).map(([catId, count]) => {
               const cat = DEFAULT_CATEGORIES.find(c => c.id === catId);
               const name = cat ? cat.name : catId;
               const colorClass = 'bg-[#7548D8]';
               const percentage = Math.round((count / historyList.length) * 100);
               return (
                 <div key={catId} className="glass-inset p-3">
                   <div className="flex justify-between gap-2 text-sm mb-1">
                     <span className="text-gray-600 capitalize">{name}</span>
                     <span className="font-medium shrink-0">{count} items ({percentage}%)</span>
                   </div>
                   <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                     <div className={`h-full ${colorClass}`} style={{ width: `${percentage}%` }} />
                   </div>
                 </div>
               )
             })}
             {historyList.length === 0 && <p className="text-gray-400 text-sm text-center">Start shopping to see analytics!</p>}
          </div>
        </section>
      </div>
    );
  };

  // --- Render ---

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        <div className="animate-pulse flex flex-col items-center max-w-xs text-center">
          <ChefHat size={48} className="text-indigo-600 mb-4" />
          
          {authError ? (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2 text-red-500 font-bold">
                <AlertCircle size={20} />
                <span>Connection Issue</span>
              </div>
              <p className="text-gray-600 text-xs">{authError}</p>
              <div className="bg-yellow-50 text-yellow-800 text-[10px] p-2 rounded-lg mt-2 text-left">
                <strong>Vercel Setup:</strong> Please ensure your Firebase keys are set in your project environment variables or in the App.jsx file.
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-gray-500 font-medium">Loading your kitchen...</p>
              {isLoadingLong && (
                <p className="text-xs text-gray-400 animate-fade-in">
                  Taking longer than usual... Check your internet or config.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @supports (padding-bottom: env(safe-area-inset-bottom)) {
          .pb-safe {
             padding-bottom: env(safe-area-inset-bottom);
          }
        }
        /* Custom scrollbar hiding */
        .scrollbar-hide::-webkit-scrollbar {
            display: none;
        }
        .scrollbar-hide {
            -ms-overflow-style: none;
            scrollbar-width: none;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
      `}</style>
      {/* Outer Container for Full Viewport on Mobile using 100dvh for proper Safari support */}
      <div className={`grocery-app ${isDarkMode ? 'theme-dark' : 'theme-light'} relative w-full h-[100dvh] font-sans text-gray-900 flex justify-center items-center`}>
        {/* Mobile Device Simulation/Actual Container */}
        <div className={`grocery-shell grocery-${activeTab} w-full max-w-md h-full shadow-2xl relative flex flex-col overflow-hidden sm:rounded-[2rem] sm:h-[95vh] sm:border-[8px] sm:border-white/70`}>
          
          {/* Status Bar */}


          {/* Fixed Top Header (Outside ScrollView) */}
          {renderHeader()}

          {/* Main Scrolling Area - Flex 1 takes available space, overflow handles scrolling */}
          <main key={activeTab} className="glass-scroll flex-1 min-h-0 overflow-y-auto relative custom-scrollbar">
            {activeTab === 'home' && renderHomeView()}
            {activeTab === 'shopping' && (
              <>
                <div role="status" className={checkoffNotice ? 'glass-status glass-surface sticky top-0 z-20 mb-3 flex items-center gap-2 px-3 py-1' : ''}>
                  {checkoffNotice && <>
                    <span className="flex-1 text-sm">{checkoffNotice.message}</span>
                    {undoableTripItem && <button type="button" onClick={() => undoCheckoff(undoableTripItem)} className="min-h-11 px-2 font-bold text-[#7548D8] [.theme-dark_&]:text-purple-300">Undo</button>}
                    <button type="button" aria-label="Dismiss message" onClick={() => setCheckoffNotice(null)} className="min-h-11 min-w-11 grid place-items-center"><X size={18} /></button>
                  </>}
                </div>
                {renderShoppingListView()}
              </>
            )}
            {activeTab === 'recipes' && renderRecipesView()}
            {activeTab === 'history' && renderHistoryView()}
            {activeTab === 'analytics' && renderAnalyticsView()}
            {activeTab === 'settings' && renderSettingsView()}
          </main>

          {activeTab === 'shopping' && (
            <div className="glass-list-action">
              <button type="button" onClick={() => openAddItemModal()} className="glass-primary">
                <Plus size={22} aria-hidden="true" /> Add item
              </button>
            </div>
          )}
          <nav aria-label="Main navigation" className="glass-nav glass-surface">
            {[
              ['home', Home, 'Home'],
              ['shopping', ShoppingCart, 'List'],
              ['recipes', ChefHat, 'Recipes'],
              ['history', Clock3, 'Recent'],
              ['analytics', Calendar, 'Plan'],
            ].map(([tab, Icon, label]) => (
              <button key={tab} type="button" aria-current={activeTab === tab ? 'page' : undefined} onClick={() => setActiveTab(tab)}>
                <span className="glass-nav-icon">{React.createElement(Icon, { size: 21, strokeWidth: activeTab === tab ? 2.25 : 1.7, "aria-hidden": true })}</span>
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <Modal isOpen={isAddItemOpen} onClose={isSavingItem ? undefined : closeAddItemModal} title={editingQuantity ? `Edit quantity · ${editingQuantity.name}` : selectedItem ? 'Add Recent Item' : 'Add Item'} bottomSheet>
            <fieldset disabled={isSavingItem} className="min-w-0 space-y-4">
              {!editingQuantity && <>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">Item name<span className="relative block mt-2"><input ref={itemNameInput} name="grocery-item-query" autoComplete="new-password" autoCorrect="off" autoCapitalize="sentences" spellCheck="false" value={newItemName} onChange={(event) => handleNewItemNameChange(event.target.value)} placeholder="Start typing…" className="w-full bg-stone-100 p-3.5 pr-11 rounded-2xl text-base normal-case tracking-normal font-medium outline-none focus:ring-2 focus:ring-purple-200" />{newItemName && <button type="button" aria-label="Clear item name" onClick={() => handleNewItemNameChange('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full text-gray-400 hover:text-gray-700"><X size={17} /></button>}</span></label>
              {recentItemSuggestions.length > 0 && (
                <div className="glass-inset overflow-hidden">
                  {recentItemSuggestions.map(item => (
                    <div key={item.id} className="flex items-center gap-2 pr-2 border-b last:border-0 border-purple-50">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItemId(item.id);
                          setNewItemName(item.name);
                          setNewItemCategory(item.category || 'other');
                          setItemSaveError(false);
                        }}
                        className="min-h-12 min-w-0 flex-1 px-3 py-2 flex items-center gap-2 text-left"
                      >
                        <strong className="min-w-0 flex-1 break-words">{item.name}</strong>
                        <CategoryBadge categoryId={item.category} compact />
                      </button>
                      <button
                        type="button"
                        aria-label={`Quick add ${item.name}`}
                        onClick={() => submitItem({ item, quantity: { value: 1, unit: 'x' } })}
                        className="shrink-0 min-h-11 my-1 px-2.5 py-2 rounded-xl text-[#7548D8] [.theme-dark_&]:text-purple-300 border border-[#7548D8] [.theme-dark_&]:border-purple-400 hover:bg-purple-50 text-[10px] font-extrabold"
                      >
                        Quick add
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {effectiveItemMatch && (
                <div className="p-3 rounded-2xl bg-purple-50 text-[#5d34ba] [.theme-dark_&]:text-purple-300 text-sm flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2"><Check size={17} aria-hidden="true" /> Matched with your item library</span>
                  <CategoryBadge categoryId={effectiveItemMatch.category} />
                  {!effectiveItemMatch.isBought && (
                    <span className="basis-full">
                      {effectiveItemMatch.name} · {formatQuantity(effectiveItemMatch)} on list.
                      {' '}{(effectiveItemMatch.quantityUnit || 'x') === currentQuantity().unit
                        ? `Adds ${formatQuantity({ quantityValue: Number(currentQuantity().value) || 1, quantityUnit: currentQuantity().unit })} to the current quantity.`
                        : `Changes the quantity to ${formatQuantity({ quantityValue: Number(currentQuantity().value) || 1, quantityUnit: currentQuantity().unit })}.`}
                    </span>
                  )}
                </div>
              )}
              </>}
              <div><p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Quantity</p><div className="grid grid-cols-5 gap-2">{['1','500 g','1 kg','1 L'].map(preset => <button key={preset} onClick={() => { setQuantityPreset(preset); setCustomQuantityOpen(false); }} className={`py-3 rounded-xl text-xs font-bold border ${!customQuantityOpen && quantityPreset === preset ? 'bg-purple-50 text-[#7548D8] border-purple-300' : 'bg-stone-100 border-stone-200 text-gray-600'}`}>{preset}</button>)}<button onClick={() => setCustomQuantityOpen(true)} className={`grid place-items-center rounded-xl border ${customQuantityOpen ? 'bg-purple-50 text-[#7548D8] border-purple-300' : 'bg-stone-100 border-stone-200'}`}><MoreHorizontal size={18} /></button></div>
                {customQuantityOpen && <div className="mt-2 p-2 rounded-xl bg-stone-100 flex gap-2"><input aria-label="Quantity amount" inputMode="decimal" value={customQuantity} onChange={(event) => setCustomQuantity(event.target.value)} className="min-w-0 w-full px-3 rounded-lg" /><div className="flex">{['x','g','kg','ml','L'].map(unit => <button key={unit} onClick={() => setCustomUnit(unit)} className={`px-2 rounded-lg text-xs ${customUnit === unit ? 'bg-white text-[#7548D8] shadow-sm' : 'text-gray-500'}`}>{unit}</button>)}</div></div>}
              </div>
              {!editingQuantity && hasItemName && !hasItemMatch && <div><p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Category</p><div className="grid grid-cols-3 gap-2">{allCategories.map(category => { const Icon = category.icon; return <button key={category.id} onClick={() => setNewItemCategory(category.id)} className={`min-h-20 p-2 glass-inset text-[10px] flex flex-col items-center justify-center gap-1 ${newItemCategory === category.id ? 'bg-purple-100 text-[#7548D8] border-purple-300' : 'text-gray-600'}`}><span className="category-accent p-2 rounded-xl border"><Icon size={18} aria-hidden="true" /></span>{category.name}</button>})}</div></div>}
              {itemSaveError && <p role="alert" className="text-sm text-gray-600">{editingQuantity ? 'Couldn’t save the quantity. Check the amount and try again.' : 'Couldn’t add the item. Please try again.'}</p>}
              {editingQuantity ? (
                <button type="button" onClick={saveQuantity} className="glass-primary">Save quantity</button>
              ) : (
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
                  <input type="checkbox" className="size-5 accent-[#7548D8]" checked={keepAdding} onChange={event => setKeepAdding(event.target.checked)} />
                  Keep adding after each item
                </label>
              )}
              {editingQuantity && (
                <button type="button" className="min-h-11 w-full font-semibold text-red-700 [.theme-dark_&]:text-red-300" onClick={() => {
                  requestItemDeletion(editingQuantity);
                  closeAddItemModal();
                }}>Remove from list</button>
              )}
              {!editingQuantity && hasItemName && !selectedItem && (
                <button type="button" onClick={() => submitItem({ keepSeparate: hasItemMatch })} className="w-full break-words bg-[#7548D8] text-white p-4 rounded-2xl font-bold shadow-lg shadow-purple-200 disabled:opacity-60">
                  {keepAdding ? `Add “${newItemName.trim()}” as new & keep going` : `Add “${newItemName.trim()}” as a new item`}
                </button>
              )}
              {!editingQuantity && effectiveItemMatch && (
                <button
                  type="button"
                  onClick={() => submitItem({ item: effectiveItemMatch })}
                  className={`w-full break-words p-4 rounded-2xl font-bold disabled:opacity-60 ${selectedItem ? 'bg-[#7548D8] text-white shadow-lg shadow-purple-200' : 'bg-purple-50 text-[#7548D8] [.theme-dark_&]:text-purple-300 border border-purple-100'}`}
                >
                  {keepAdding ? `Add “${effectiveItemMatch.name}” & keep going` : selectedItem ? 'Save to Shopping List' : `Add “${effectiveItemMatch.name}” from your library`}
                </button>
              )}
            </fieldset>
          </Modal>

          <Modal isOpen={isAddRecipeOpen} onClose={isImportingRecipe || isSavingRecipe ? undefined : () => setIsAddRecipeOpen(false)} title="New Recipe">
             <div className="space-y-4">
              <div>
                <label htmlFor="recipe-link" className="block text-sm font-medium text-gray-700 mb-1">Recipe link</label>
                <div className="glass-recipe-link-row">
                  <input id="recipe-link" type="url" value={recipeLink} onChange={(event) => setRecipeLink(event.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter') importRecipe(); }}
                    placeholder="https://…" className="w-full min-w-0 p-3 border border-gray-300 rounded-xl text-base" />
                  <button type="button" className="glass-primary glass-recipe-import" disabled={!recipeLink.trim() || isImportingRecipe || isSavingRecipe}
                    onClick={importRecipe}>{isImportingRecipe ? 'Importing…' : 'Import'}</button>
                </div>
                {recipeImport && (
                  <div className="glass-inset mt-3 flex items-center gap-3 p-3">
                    {recipeImport.imageUrl && (
                      <img src={recipeImport.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true; }} />
                    )}
                    <p role="status" className="text-sm">Review the ingredients, categories, and instructions before saving.</p>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Recipe Name</label>
                <input type="text" value={newRecipeName} onChange={(e) => setNewRecipeName(e.target.value)} placeholder="e.g. Spaghetti Carbonara" className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-base" />
              </div>
              
              {/* New Dynamic Ingredient Inputs */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Ingredients</label>
                <div className="space-y-2">
                  {newRecipeIngredients.map((ing, index) => (
                    <div key={index} className="glass-ingredient-row">
                      <input 
                        type="text"
                        value={ing.name}
                        onChange={(e) => updateNewRecipeIngredient(index, 'name', e.target.value)}
                        placeholder="Ingredient"
                        aria-label={`Ingredient ${index + 1}`}
                        className="min-w-0 bg-gray-50 px-2 py-2.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none text-base"
                      />
                      <select
                        value={ing.category}
                        aria-label={`Category for ${ing.name || `ingredient ${index + 1}`}`}
                        onChange={(e) => updateNewRecipeIngredient(index, 'category', e.target.value)}
                        className="w-full min-w-0 bg-gray-50 p-2.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                      >
                        {DEFAULT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      <button 
                        onClick={() => removeNewRecipeIngredientRow(index)}
                        aria-label={`Remove ingredient ${index + 1}`}
                        className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ))}
                </div>
                <button 
                  onClick={addNewRecipeIngredientRow}
                  className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  <Plus size={16} /> Add Ingredient
                </button>
              </div>

               <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label>
                <textarea value={newRecipeInstructions} onChange={(e) => setNewRecipeInstructions(e.target.value)} placeholder="1. Boil pasta..." rows={5} className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none resize-none text-base" />
              </div>
              {recipeFormError && <p role="alert" className="text-sm text-red-600">{recipeFormError}</p>}
              <button onClick={addRecipe} disabled={isImportingRecipe || isSavingRecipe || !newRecipeName.trim()}
                className="glass-primary w-full px-4 py-3">{isSavingRecipe ? 'Saving…' : 'Save Recipe'}</button>
            </div>
          </Modal>

          <Modal isOpen={Boolean(itemToDelete)}
            onClose={isDeletingItem ? undefined : () => setItemToDelete(null)}
            title={itemToDelete ? `Delete ${itemToDelete.name}?` : ''}>
            <div className="space-y-4">
              <p className="text-sm">{itemToDelete?.isBought
                ? 'This removes the item from Recently Bought.'
                : 'This removes the item from your shopping list.'}</p>
              {deleteItemError && <p role="alert" className="text-sm text-red-600">{deleteItemError}</p>}
              <div className="flex gap-2">
                <button type="button" disabled={isDeletingItem} onClick={() => setItemToDelete(null)}
                  className="glass-inset min-h-11 flex-1 p-3 font-semibold">Cancel</button>
                <button type="button" disabled={isDeletingItem} onClick={deleteItem}
                  className="min-h-11 flex-1 rounded-xl bg-red-700 p-3 font-semibold text-white disabled:opacity-60">
                  {isDeletingItem ? 'Deleting…' : 'Delete item'}
                </button>
              </div>
            </div>
          </Modal>

          <Modal isOpen={Boolean(deleteYear)} onClose={() => setDeleteYear(null)} title={`Delete ${deleteYear || ''} shopping data?`}>
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-red-50 text-red-800 text-sm"><strong>This cannot be undone.</strong><p className="mt-1">All checked-off items and shopping analytics recorded for {deleteYear} will be deleted. Recipes and items still on your active shopping list will remain.</p></div>
              <div className="flex gap-2"><button onClick={() => setDeleteYear(null)} className="flex-1 p-3 rounded-xl bg-gray-100 font-bold text-gray-700">Cancel</button><button onClick={deleteYearData} className="flex-1 p-3 rounded-xl bg-red-600 font-bold text-white">Delete {deleteYear}</button></div>
            </div>
          </Modal>

          <Modal isOpen={!!selectedRecipe} onClose={() => setSelectedRecipe(null)} title={selectedRecipe?.name}>
             {selectedRecipe && (
                <RecipeDetailContent 
                  recipe={selectedRecipe} 
                  onUpdate={updateRecipe}
                  onAddIngredients={addRecipeToShoppingList}
                />
             )}
          </Modal>

          <Modal isOpen={isSelectRecipeOpen} onClose={() => setIsSelectRecipeOpen(false)} title="Select Meal">
            <div className="space-y-3">
               <p className="text-sm text-gray-500">This will add the meal to your plan and ingredients to your list.</p>
               
               {/* Search Bar for Select Meal */}
               <div className="relative mb-2">
                  <Search className="absolute left-3 top-3 text-gray-400" size={18} />
                  <input 
                    autoFocus
                    type="text" 
                    placeholder="Search available recipes..." 
                    value={mealSearchTerm}
                    onChange={(e) => setMealSearchTerm(e.target.value)}
                    className="w-full bg-gray-50 pl-10 pr-10 py-2.5 rounded-xl font-medium outline-none focus:ring-2 ring-indigo-100 border border-transparent focus:border-indigo-200 transition-all text-base"
                  />
                  {mealSearchTerm && (
                    <button 
                      onClick={() => setMealSearchTerm('')} 
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      <X size={18} />
                    </button>
                  )}
               </div>

               {/* Filtered List Logic */}
               {(() => {
                 const filteredMealRecipes = recipes.filter(r => r.name.toLowerCase().includes(mealSearchTerm.toLowerCase()));
                 
                 if (filteredMealRecipes.length === 0) {
                   return <div className="text-center py-8 text-gray-400">No recipes match "{mealSearchTerm}".</div>;
                 }

                 return filteredMealRecipes.map(recipe => (
                   <button key={recipe.id} onClick={() => { planMeal(recipe, planningDayOffset); setIsSelectRecipeOpen(false); }} className="glass-inset w-full text-left p-4 group">
                     <div className="flex justify-between items-center">
                       <span className="font-bold text-gray-700 group-hover:text-indigo-700">{recipe.name}</span>
                       <CalendarPlus size={18} className="text-gray-300 group-hover:text-indigo-500" />
                     </div>
                     <span className="text-xs text-gray-400">{recipe.ingredients.length} ingredients</span>
                   </button>
                 ));
               })()}
            </div>
          </Modal>
        </div>
      </div>
    </>
  );
}
