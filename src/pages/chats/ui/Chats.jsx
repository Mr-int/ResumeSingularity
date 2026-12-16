import React from 'react';
import '../../../shared/styles/projects.css';
import dogRepairmanImg from '../../../assets/other/dog-repairman.png';

const ChatsPage = () => (
    <div className="chatsPage chatsPage--wip">
        <section className="projects projects--wip chatsPage__wip">
            <div className="projects__wip">
                <img
                    className="projects__wipImg"
                    src={dogRepairmanImg}
                    alt=""
                    width={280}
                    height={280}
                />
            </div>
        </section>
    </div>
);

export default ChatsPage;
