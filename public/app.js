const { useState, useEffect } = React;


function RoomItem({ room, onMove, currentStatus }) {
    const getOtherStatuses = () => {
        const allStatuses = ['free', 'booked', 'occupied', 'cleaning'];
        return allStatuses.filter(s => s !== currentStatus);
    };

    const getStatusLabel = (status) => {
        const labels = {
            'free': 'Свободные',
            'booked': 'Забронированные',
            'occupied': 'Занятые',
            'cleaning': 'Уборка'
        };
        return labels[status] || status;
    };

    const getButtonClass = (status) => {
        const classes = {
            'free': 'btn-free',
            'booked': 'btn-booked',
            'occupied': 'btn-occupied',
            'cleaning': 'btn-cleaning'
        };
        return classes[status] || '';
    };

    return (
        <div className="room-item">
            <div className="room-name">{room.name}</div>
            <div className="room-actions">
                {getOtherStatuses().map(status => (
                    <button
                        key={status}
                        className={getButtonClass(status)}
                        onClick={() => onMove(room.id, status)}
                    >
                        → {getStatusLabel(status)}
                    </button>
                ))}
            </div>
        </div>
    );
}


function RoomList({ title, rooms, onMove, status, className }) {
    return (
        <div className={`list-section ${className}`}>
            <h2>{title}</h2>
            {rooms.length === 0 ? (
                <div className="empty-list">Список пуст</div>
            ) : (
                rooms.map(room => (
                    <RoomItem
                        key={room.id}
                        room={room}
                        onMove={onMove}
                        currentStatus={status}
                    />
                ))
            )}
        </div>
    );
}


function App() {
    const [free, setFree] = useState([]);
    const [booked, setBooked] = useState([]);
    const [occupied, setOccupied] = useState([]);
    const [cleaning, setCleaning] = useState([]);
    const [newRoomName, setNewRoomName] = useState('');
    const [currentUser, setCurrentUser] = useState('');
    const [loading, setLoading] = useState(true);

    
    const checkAuth = (response) => {
        if (response.status === 401) {
            window.location.href = '/login';
            return false;
        }
        return true;
    };

    
    const loadRooms = async () => {
        try {
            const response = await fetch('/api/rooms', {
                credentials: 'include'
            });
            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setFree(data.free || []);
                setBooked(data.booked || []);
                setOccupied(data.occupied || []);
                setCleaning(data.cleaning || []);
            }
        } catch (error) {
            console.error('Ошибка загрузки номеров:', error);
        }
    };

    const loadCurrentUser = async () => {
        try {
            const response = await fetch('/api/current-user', {
                credentials: 'include'
            });
            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setCurrentUser(data.username || '');
            }
        } catch (error) {
            console.error('Ошибка загрузки пользователя:', error);
        }
    };

    useEffect(() => {
        const init = async () => {
            setLoading(true);
            try {
                await Promise.all([loadRooms(), loadCurrentUser()]);
            } catch (error) {
                console.error('Ошибка инициализации:', error);
            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

  
    const handleAddRoom = async (e) => {
        e.preventDefault();
        if (!newRoomName.trim()) return;

        try {
            const response = await fetch('/api/rooms', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ name: newRoomName }),
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setFree(prev => [...prev, data.room]);
                setNewRoomName('');
            } else {
                const error = await response.json();
                alert('Ошибка при добавлении номера: ' + (error.error || 'Неизвестная ошибка'));
            }
        } catch (error) {
            console.error('Ошибка добавления номера:', error);
            alert('Ошибка при добавлении номера');
        }
    };

   
    const handleMoveRoom = async (roomId, newStatus) => {
        try {
            const response = await fetch(`/api/rooms/${roomId}/move`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ status: newStatus }),
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                const updatedRoom = data.room;
                
               
                setFree(prev => prev.filter(r => r.id !== roomId));
                setBooked(prev => prev.filter(r => r.id !== roomId));
                setOccupied(prev => prev.filter(r => r.id !== roomId));
                setCleaning(prev => prev.filter(r => r.id !== roomId));
                
              
                if (newStatus === 'free') {
                    setFree(prev => [...prev, updatedRoom]);
                } else if (newStatus === 'booked') {
                    setBooked(prev => [...prev, updatedRoom]);
                } else if (newStatus === 'occupied') {
                    setOccupied(prev => [...prev, updatedRoom]);
                } else if (newStatus === 'cleaning') {
                    setCleaning(prev => [...prev, updatedRoom]);
                }
            } else {
                const error = await response.json();
                alert('Ошибка при перемещении номера: ' + (error.error || 'Неизвестная ошибка'));
            }
        } catch (error) {
            console.error('Ошибка перемещения номера:', error);
            alert('Ошибка при перемещении номера');
        }
    };

   
    const handleClearAll = async () => {
        if (!confirm('Вы уверены, что хотите удалить все номера из всех списков?')) {
            return;
        }

        try {
            const response = await fetch('/api/rooms', {
                method: 'DELETE',
                credentials: 'include'
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                setFree([]);
                setBooked([]);
                setOccupied([]);
                setCleaning([]);
            } else {
                const error = await response.json();
                alert('Ошибка при очистке списков: ' + (error.error || 'Неизвестная ошибка'));
            }
        } catch (error) {
            console.error('Ошибка очистки списков:', error);
            alert('Ошибка при очистке списков');
        }
    };

    if (loading) {
        return <div className="loading">Загрузка...</div>;
    }

    return (
        <div className="app">
            <div className="user-info">
                <strong>Пользователь: {currentUser}</strong> | 
                <a href="/login"> Выход</a>
            </div>
            
            <h1>Управление номерами отеля</h1>
            
            <form onSubmit={handleAddRoom} className="add-form">
                <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="Номер комнаты (например, 101)"
                    required
                />
                <input type="submit" value="Добавить номер" />
            </form>
            
            <div className="container">
                <RoomList
                    title="Свободные"
                    rooms={free}
                    onMove={handleMoveRoom}
                    status="free"
                    className="free"
                />
                <RoomList
                    title="Забронированные"
                    rooms={booked}
                    onMove={handleMoveRoom}
                    status="booked"
                    className="booked"
                />
                <RoomList
                    title="Занятые"
                    rooms={occupied}
                    onMove={handleMoveRoom}
                    status="occupied"
                    className="occupied"
                />
                <RoomList
                    title="Уборка"
                    rooms={cleaning}
                    onMove={handleMoveRoom}
                    status="cleaning"
                    className="cleaning"
                />
            </div>
            
            <div className="clear-section">
                <button onClick={handleClearAll} className="btn-clear">
                    Очистить все списки
                </button>
            </div>
        </div>
    );
}


const styles = `
    .app {
        max-width: 1400px;
        margin: 0 auto;
        padding: 20px;
    }
    .user-info {
        text-align: right;
        margin-bottom: 20px;
    }
    .user-info a {
        color: #666;
        text-decoration: none;
        padding: 5px 10px;
        border: 1px solid #ddd;
        border-radius: 4px;
        margin-left: 10px;
    }
    h1 {
        color: #333;
        text-align: center;
        margin-bottom: 30px;
    }
    .container {
        display: flex;
        gap: 20px;
        margin-bottom: 30px;
        flex-wrap: wrap;
    }
    .list-section {
        flex: 1;
        min-width: 250px;
        background-color: #ffffff;
        border: 2px solid #ddd;
        border-radius: 8px;
        padding: 20px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .list-section h2 {
        margin-top: 0;
        color: #555;
        border-bottom: 2px solid #ddd;
        padding-bottom: 10px;
    }
    .free h2 {
        color: #4CAF50;
    }
    .booked h2 {
        color: #2196F3;
    }
    .occupied h2 {
        color: #f44336;
    }
    .cleaning h2 {
        color: #FF9800;
    }
    .room-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px;
        margin-bottom: 10px;
        background-color: #f9f9f9;
        border-radius: 4px;
        border-left: 4px solid #ddd;
    }
    .free .room-item {
        border-left-color: #4CAF50;
    }
    .booked .room-item {
        border-left-color: #2196F3;
    }
    .occupied .room-item {
        border-left-color: #f44336;
    }
    .cleaning .room-item {
        border-left-color: #FF9800;
    }
    .room-name {
        flex: 1;
        font-weight: bold;
    }
    .room-actions {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
    }
    button {
        padding: 5px 10px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        transition: background-color 0.3s;
    }
    .btn-free {
        background-color: #4CAF50;
        color: white;
    }
    .btn-free:hover {
        background-color: #45a049;
    }
    .btn-booked {
        background-color: #2196F3;
        color: white;
    }
    .btn-booked:hover {
        background-color: #0b7dda;
    }
    .btn-occupied {
        background-color: #f44336;
        color: white;
    }
    .btn-occupied:hover {
        background-color: #da190b;
    }
    .btn-cleaning {
        background-color: #FF9800;
        color: white;
    }
    .btn-cleaning:hover {
        background-color: #e68900;
    }
    .btn-clear {
        background-color: #ff9800;
        color: white;
        padding: 10px 20px;
        font-size: 14px;
    }
    .btn-clear:hover {
        background-color: #e68900;
    }
    .add-form {
        background-color: #ffffff;
        border: 2px solid #333;
        padding: 20px;
        border-radius: 5px;
        margin-bottom: 20px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .add-form input[type="text"] {
        padding: 10px;
        width: 300px;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 14px;
        margin-right: 10px;
    }
    .add-form input[type="submit"] {
        padding: 10px 20px;
        background-color: #4CAF50;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }
    .add-form input[type="submit"]:hover {
        background-color: #45a049;
    }
    .clear-section {
        text-align: center;
        margin-top: 20px;
    }
    .empty-list {
        color: #999;
        font-style: italic;
        text-align: center;
        padding: 20px;
    }
    .loading {
        text-align: center;
        padding: 50px;
        font-size: 18px;
    }
`;


const styleSheet = document.createElement("style");
styleSheet.innerText = styles;
document.head.appendChild(styleSheet);


const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
